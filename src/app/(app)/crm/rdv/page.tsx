import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CrmAppointmentStatus, type Prisma } from "@/generated/prisma/client";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import { prisma } from "@/lib/prisma";
import { runSeries } from "@/lib/db/serial";
import { crmVisibility } from "@/lib/crm/scope";
import { commercialTeamUserIds } from "@/lib/crm/team";
import {
  APPOINTMENT_STATUS_LABELS,
  appointmentStatusTone,
  meetingTypeLabel,
} from "@/lib/crm/appointment-meta";
import { firstParam } from "@/lib/list/search-params";
import {
  clampPage,
  DEFAULT_PAGE_SIZE,
  pageSkip,
  parsePage,
  totalPages,
} from "@/lib/list/pagination";
import { PageHeader } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";
import { Surface } from "@/components/ui/surface";
import { Badge } from "@/components/ui/badge";
import { ListSearchForm } from "@/components/ui/list-search-form";
import { ListPagination } from "@/components/ui/list-pagination";
import { AppointmentActions } from "@/components/crm/appointment-actions";

export const metadata: Metadata = { title: "RDV" };

type Vue = "retard" | "aujourdhui" | "avenir" | "clos";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function parseVue(raw: string | undefined): Vue {
  if (raw === "retard" || raw === "avenir" || raw === "clos") return raw;
  return "aujourdhui";
}

function formatTimeRange(startsAt: Date, endsAt: Date | null): string {
  const datePart = startsAt.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const startTime = startsAt.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (!endsAt) return `${datePart} · ${startTime}`;
  const endTime = endsAt.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart} · ${startTime}–${endTime}`;
}

export default async function CrmRdvPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  if (!hasPermission(user, "crm.access")) redirect("/accueil");

  const vis = crmVisibility(user);
  const teamIds =
    vis === "team" ? await commercialTeamUserIds() : ([] as string[]);
  const assigneeWhere: Prisma.CrmAppointmentWhereInput =
    vis === "global"
      ? {}
      : vis === "team"
        ? { assigneeId: { in: Array.from(new Set([user.id, ...teamIds])) } }
        : { assigneeId: user.id };

  const raw = await searchParams;
  const q = (firstParam(raw.q) ?? "").trim();
  const vue = parseVue(firstParam(raw.vue));

  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const searchWhere: Prisma.CrmAppointmentWhereInput | undefined = q
    ? {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { location: { contains: q, mode: "insensitive" } },
          {
            opportunity: {
              organization: { name: { contains: q, mode: "insensitive" } },
            },
          },
          { client: { name: { contains: q, mode: "insensitive" } } },
          { assignee: { firstName: { contains: q, mode: "insensitive" } } },
          { assignee: { lastName: { contains: q, mode: "insensitive" } } },
        ],
      }
    : undefined;

  const baseAnd: Prisma.CrmAppointmentWhereInput[] = [
    assigneeWhere,
    ...(searchWhere ? [searchWhere] : []),
  ];

  const retardWhere: Prisma.CrmAppointmentWhereInput = {
    status: CrmAppointmentStatus.SCHEDULED,
    startsAt: { lt: todayStart },
  };
  const aujourdhuiWhere: Prisma.CrmAppointmentWhereInput = {
    status: CrmAppointmentStatus.SCHEDULED,
    startsAt: { gte: todayStart, lte: todayEnd },
  };
  const avenirWhere: Prisma.CrmAppointmentWhereInput = {
    status: CrmAppointmentStatus.SCHEDULED,
    startsAt: { gt: todayEnd },
  };
  const closWhere: Prisma.CrmAppointmentWhereInput = {
    status: { not: CrmAppointmentStatus.SCHEDULED },
  };

  const [countRetard, countAujourdhui, countAvenir, countClos] = await runSeries(
    [
      () =>
        prisma.crmAppointment.count({
          where: { AND: [...baseAnd, retardWhere] },
        }),
      () =>
        prisma.crmAppointment.count({
          where: { AND: [...baseAnd, aujourdhuiWhere] },
        }),
      () =>
        prisma.crmAppointment.count({
          where: { AND: [...baseAnd, avenirWhere] },
        }),
      () =>
        prisma.crmAppointment.count({
          where: { AND: [...baseAnd, closWhere] },
        }),
    ],
  );

  const vueWhere =
    vue === "retard"
      ? retardWhere
      : vue === "aujourdhui"
        ? aujourdhuiWhere
        : vue === "avenir"
          ? avenirWhere
          : closWhere;

  const total =
    vue === "retard"
      ? countRetard
      : vue === "aujourdhui"
        ? countAujourdhui
        : vue === "avenir"
          ? countAvenir
          : countClos;

  const pageSize = DEFAULT_PAGE_SIZE;
  const page = clampPage(parsePage(firstParam(raw.page)), total, pageSize);
  const rows = await prisma.crmAppointment.findMany({
    where: { AND: [...baseAnd, vueWhere] },
    include: {
      opportunity: {
        select: {
          id: true,
          organization: { select: { name: true } },
        },
      },
      client: { select: { id: true, name: true } },
      assignee: { select: { firstName: true, lastName: true } },
    },
    orderBy:
      vue === "clos" || vue === "retard"
        ? { startsAt: "desc" }
        : { startsAt: "asc" },
    skip: pageSkip(page, pageSize),
    take: pageSize,
  });

  const listParams: Record<string, string | undefined> = {
    q: q || undefined,
    vue: vue === "aujourdhui" ? undefined : vue,
  };

  const vueLinks: { id: Vue; label: string; count: number; alert?: boolean }[] =
    [
      {
        id: "retard",
        label: "En retard",
        count: countRetard,
        alert: countRetard > 0,
      },
      { id: "aujourdhui", label: "Aujourd’hui", count: countAujourdhui },
      { id: "avenir", label: "À venir", count: countAvenir },
      { id: "clos", label: "Clos", count: countClos },
    ];

  return (
    <PageShell>
      <PageHeader
        title="RDV"
        description={
          vis === "own"
            ? "Vos rendez-vous prospects / clients."
            : "Agenda RDV de l’équipe commerciale."
        }
        backHref="/commercial"
        backLabel="Retour Commercial"
        breadcrumbs={[
          { label: "Commercial", href: "/commercial" },
          { label: "RDV" },
        ]}
        actions={
          <Link
            href="/crm/rdv/nouveau"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-msk-blue px-3 text-sm font-medium text-white transition hover:bg-msk-blue/90"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Nouveau RDV
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Suspense
          fallback={
            <div className="h-10 w-full max-w-sm animate-pulse rounded-xl bg-msk-chalk" />
          }
        >
          <ListSearchForm
            placeholder="Titre, prospect, client, lieu…"
            className="sm:max-w-md"
          />
        </Suspense>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {vueLinks.map((v) => {
          const active = vue === v.id;
          const p = new URLSearchParams();
          if (v.id !== "aujourdhui") p.set("vue", v.id);
          if (q) p.set("q", q);
          const qs = p.toString();
          return (
            <Link
              key={v.id}
              prefetch={false}
              href={qs ? `/crm/rdv?${qs}` : "/crm/rdv"}
              className={
                active
                  ? "inline-flex items-center gap-1.5 rounded-lg bg-msk-blue px-3 py-1.5 font-medium text-white"
                  : v.alert
                    ? "inline-flex items-center gap-1.5 rounded-lg border border-msk-coral/35 bg-msk-coral/6 px-3 py-1.5 font-medium text-msk-coral hover:bg-msk-coral/10"
                    : "inline-flex items-center gap-1.5 rounded-lg border border-msk-ink/15 bg-white px-3 py-1.5 text-msk-ink/60 hover:bg-msk-chalk/60"
              }
            >
              <span>{v.label}</span>
              <span
                className={
                  active
                    ? "rounded-full bg-white/20 px-1.5 py-0.5 text-xs tabular-nums"
                    : v.alert
                      ? "rounded-full bg-msk-coral/15 px-1.5 py-0.5 text-xs tabular-nums text-msk-coral"
                      : "rounded-full bg-msk-ink/6 px-1.5 py-0.5 text-xs tabular-nums text-msk-ink/60"
                }
              >
                {v.count}
              </span>
            </Link>
          );
        })}
      </div>

      <Surface className="p-0">
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-msk-ink/45">
            {q
              ? `Aucun RDV pour « ${q} ».`
              : vue === "retard"
                ? "Aucun RDV en retard."
                : vue === "aujourdhui"
                  ? "Aucun RDV aujourd’hui."
                  : vue === "avenir"
                    ? "Aucun RDV planifié."
                    : "Pas encore d’historique RDV."}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-msk-ink/6 px-4">
              {rows.map((a) => {
                const isOverdue =
                  a.status === CrmAppointmentStatus.SCHEDULED &&
                  a.startsAt < todayStart;
                const typeLabel = meetingTypeLabel(a.meetingType);
                const previewText =
                  a.status !== CrmAppointmentStatus.SCHEDULED
                    ? a.outcomeNote
                    : a.notes;

                return (
                  <li
                    key={a.id}
                    className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/crm/rdv/${a.id}`}
                          className="font-medium text-msk-ink hover:text-msk-blue hover:underline"
                        >
                          {a.title}
                        </Link>
                        <Badge
                          tone={appointmentStatusTone(a.status, isOverdue)}
                        >
                          {isOverdue
                            ? "En retard"
                            : APPOINTMENT_STATUS_LABELS[a.status]}
                        </Badge>
                        {typeLabel ? (
                          <Badge tone="muted">{typeLabel}</Badge>
                        ) : null}
                      </div>

                      <p className="text-sm text-msk-ink/65">
                        <span className="tabular-nums">
                          {formatTimeRange(a.startsAt, a.endsAt)}
                        </span>
                        {a.location ? ` · ${a.location}` : ""}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-msk-ink/50">
                        {a.opportunity ? (
                          <Link
                            href={`/crm/prospects/${a.opportunity.id}`}
                            className="font-medium text-msk-blue hover:underline"
                          >
                            Prospect : {a.opportunity.organization.name}
                          </Link>
                        ) : null}
                        {a.client ? (
                          <Link
                            href={`/commercial/clients/${a.client.id}`}
                            className="font-medium text-msk-blue hover:underline"
                          >
                            Client : {a.client.name}
                          </Link>
                        ) : null}
                        <span>
                          · {a.assignee.firstName} {a.assignee.lastName}
                        </span>
                      </div>

                      {previewText ? (
                        <p className="line-clamp-2 text-xs text-msk-ink/55">
                          {previewText}
                        </p>
                      ) : null}
                    </div>

                    {a.status === CrmAppointmentStatus.SCHEDULED ? (
                      <AppointmentActions
                        appointmentId={a.id}
                        opportunityId={a.opportunityId}
                        clientId={a.clientId}
                        initial={{
                          title: a.title,
                          startsAt: a.startsAt.toISOString(),
                          endsAt: a.endsAt ? a.endsAt.toISOString() : null,
                          location: a.location,
                          meetingType: a.meetingType,
                          notes: a.notes,
                        }}
                        className="shrink-0"
                      />
                    ) : (
                      <Link
                        href={`/crm/rdv/${a.id}`}
                        className="shrink-0 text-sm font-medium text-msk-blue hover:underline"
                      >
                        Fiche RDV
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
            <ListPagination
              pathname="/crm/rdv"
              searchParams={listParams}
              page={page}
              totalPages={totalPages(total, pageSize)}
              total={total}
              pageSize={pageSize}
            />
          </>
        )}
      </Surface>
    </PageShell>
  );
}
