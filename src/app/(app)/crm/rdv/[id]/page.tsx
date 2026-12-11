import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CrmAppointmentStatus } from "@/generated/prisma/client";
import { Calendar, ExternalLink, MapPin, User } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import { prisma } from "@/lib/prisma";
import { canMutateCrmDeal, crmVisibility } from "@/lib/crm/scope";
import { commercialTeamUserIds } from "@/lib/crm/team";
import {
  APPOINTMENT_STATUS_LABELS,
  appointmentStatusTone,
  meetingTypeLabel,
} from "@/lib/crm/appointment-meta";
import { PageHeader } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";
import { Surface } from "@/components/ui/surface";
import { Badge } from "@/components/ui/badge";
import { AppointmentActions } from "@/components/crm/appointment-actions";

export const metadata: Metadata = { title: "Fiche RDV" };

function formatDateTimeRange(startsAt: Date, endsAt: Date | null): string {
  const datePart = startsAt.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const startTime = startsAt.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (!endsAt) return `${datePart} à ${startTime}`;
  const endTime = endsAt.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart} · ${startTime}–${endTime}`;
}

export default async function CrmRdvDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!hasPermission(user, "crm.access")) redirect("/accueil");

  const { id } = await params;

  const appt = await prisma.crmAppointment.findUnique({
    where: { id },
    include: {
      opportunity: {
        select: {
          id: true,
          ownerId: true,
          organization: { select: { id: true, name: true } },
        },
      },
      client: { select: { id: true, name: true, ownerId: true } },
      assignee: { select: { id: true, firstName: true, lastName: true } },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
    },
  });

  if (!appt) notFound();

  const vis = crmVisibility(user);
  if (vis === "own" && appt.assigneeId !== user.id) {
    redirect("/crm/rdv");
  }
  if (vis === "team") {
    const teamIds = await commercialTeamUserIds();
    const allowed = new Set([user.id, ...teamIds]);
    if (!allowed.has(appt.assigneeId)) redirect("/crm/rdv");
  }

  const ownerId =
    appt.opportunity?.ownerId ?? appt.client?.ownerId ?? appt.assigneeId;
  const canMutate =
    hasPermission(user, "crm.activity.log") && canMutateCrmDeal(user, ownerId);

  const activities = appt.opportunityId
    ? await prisma.crmActivity.findMany({
        where: { opportunityId: appt.opportunityId },
        include: {
          actor: { select: { firstName: true, lastName: true } },
        },
        orderBy: { occurredAt: "desc" },
        take: 10,
      })
    : [];

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const isOverdue =
    appt.status === CrmAppointmentStatus.SCHEDULED &&
    appt.startsAt < todayStart;
  const typeLabel = meetingTypeLabel(appt.meetingType);

  return (
    <PageShell>
      <PageHeader
        title={appt.title}
        description="Détails, préparation et compte rendu du rendez-vous."
        backHref="/crm/rdv"
        backLabel="Retour RDV"
        breadcrumbs={[
          { label: "Commercial", href: "/commercial" },
          { label: "RDV", href: "/crm/rdv" },
          { label: appt.title },
        ]}
      />

      <Surface className="overflow-hidden p-0">
        <div className="bg-gradient-to-br from-msk-blue/6 via-white to-msk-chalk/80 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-msk-blue/10 px-2 py-0.5 text-xs font-semibold tracking-caps uppercase text-msk-blue">
                  Rendez-vous
                </span>
                {typeLabel ? <Badge tone="muted">{typeLabel}</Badge> : null}
                <Badge tone={appointmentStatusTone(appt.status, isOverdue)}>
                  {isOverdue
                    ? "En retard"
                    : APPOINTMENT_STATUS_LABELS[appt.status]}
                </Badge>
              </div>
              <h1 className="text-xl font-semibold text-msk-ink sm:text-2xl">
                {appt.title}
              </h1>
            </div>
          </div>

          <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-2.5">
              <Calendar
                className="mt-0.5 h-4 w-4 shrink-0 text-msk-blue"
                aria-hidden
              />
              <div>
                <dt className="text-xs font-semibold tracking-caps uppercase text-msk-ink/40">
                  Date & horaire
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-msk-ink">
                  {formatDateTimeRange(appt.startsAt, appt.endsAt)}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-msk-blue"
                aria-hidden
              />
              <div>
                <dt className="text-xs font-semibold tracking-caps uppercase text-msk-ink/40">
                  Lieu / visio
                </dt>
                <dd className="mt-0.5 text-sm text-msk-ink">
                  {appt.location || "Non précisé"}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <User
                className="mt-0.5 h-4 w-4 shrink-0 text-msk-blue"
                aria-hidden
              />
              <div>
                <dt className="text-xs font-semibold tracking-caps uppercase text-msk-ink/40">
                  Assigné
                </dt>
                <dd className="mt-0.5 text-sm text-msk-ink">
                  {appt.assignee.firstName} {appt.assignee.lastName}
                </dd>
              </div>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-caps uppercase text-msk-ink/40">
                Rattaché à
              </dt>
              <dd className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                {appt.opportunity ? (
                  <Link
                    href={`/crm/prospects/${appt.opportunity.id}`}
                    className="inline-flex items-center gap-1 font-medium text-msk-blue hover:underline"
                  >
                    {appt.opportunity.organization.name}
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </Link>
                ) : null}
                {appt.client ? (
                  <Link
                    href={`/commercial/clients/${appt.client.id}`}
                    className="inline-flex items-center gap-1 font-medium text-msk-blue hover:underline"
                  >
                    {appt.client.name}
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </Link>
                ) : null}
                {!appt.opportunity && !appt.client ? (
                  <span className="text-msk-ink/45">—</span>
                ) : null}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-msk-ink/8 bg-white/80 px-5 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3 text-xs text-msk-ink/50">
            <span>
              Créé par {appt.createdBy.firstName} {appt.createdBy.lastName} le{" "}
              {appt.createdAt.toLocaleDateString("fr-FR")}
            </span>
            {appt.completedAt ? (
              <span>
                · Clos le {appt.completedAt.toLocaleString("fr-FR")}
              </span>
            ) : null}
          </div>

          {canMutate && appt.status === CrmAppointmentStatus.SCHEDULED ? (
            <AppointmentActions
              appointmentId={appt.id}
              opportunityId={appt.opportunityId}
              clientId={appt.clientId}
              showDetailLink={false}
              initial={{
                title: appt.title,
                startsAt: appt.startsAt.toISOString(),
                endsAt: appt.endsAt ? appt.endsAt.toISOString() : null,
                location: appt.location,
                meetingType: appt.meetingType,
                notes: appt.notes,
              }}
            />
          ) : null}
        </div>
      </Surface>

      <div className="grid gap-5 lg:grid-cols-2">
        <Surface className="space-y-3 p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-msk-ink">
            Notes de préparation
          </h2>
          {appt.notes ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-msk-ink/80">
              {appt.notes}
            </p>
          ) : (
            <p className="text-sm text-msk-ink/45">
              Aucune note de préparation renseignée.
            </p>
          )}
        </Surface>

        <Surface className="space-y-3 p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-msk-ink">
            {appt.status === CrmAppointmentStatus.DONE
              ? "Compte rendu"
              : appt.status === CrmAppointmentStatus.SCHEDULED
                ? "Compte rendu (après clôture)"
                : "Motif / note de clôture"}
          </h2>
          {appt.outcomeNote ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-msk-ink/80">
              {appt.outcomeNote}
            </p>
          ) : (
            <p className="text-sm text-msk-ink/45">
              {appt.status === CrmAppointmentStatus.SCHEDULED
                ? "Le compte rendu sera enregistré lorsque le RDV sera marqué tenu, absent ou annulé."
                : "Aucun compte rendu saisi lors de la clôture."}
            </p>
          )}
        </Surface>
      </div>

      {appt.opportunityId ? (
        <Surface className="space-y-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-msk-ink">
              Historique récent du prospect
            </h2>
            <Link
              href={`/crm/prospects/${appt.opportunityId}`}
              className="text-xs font-medium text-msk-blue hover:underline"
            >
              Voir la fiche prospect
            </Link>
          </div>
          {activities.length === 0 ? (
            <p className="text-sm text-msk-ink/45">
              Aucune activité enregistrée sur ce prospect.
            </p>
          ) : (
            <ul className="divide-y divide-msk-ink/6">
              {activities.map((act) => (
                <li key={act.id} className="py-2.5 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium text-msk-ink">
                      {act.summary}
                    </span>
                    <span className="text-xs tabular-nums text-msk-ink/45">
                      {act.occurredAt.toLocaleString("fr-FR", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · {act.actor.firstName} {act.actor.lastName}
                    </span>
                  </div>
                  {act.body ? (
                    <p className="mt-1 whitespace-pre-wrap text-xs text-msk-ink/65">
                      {act.body}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Surface>
      ) : null}
    </PageShell>
  );
}
