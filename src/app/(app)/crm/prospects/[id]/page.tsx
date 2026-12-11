import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Building2,
  CalendarClock,
  CalendarPlus,
  Globe2,
  Layers,
  Mail,
  MapPin,
  MessageSquareText,
  Pencil,
  Phone,
  UserRound,
} from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import { prisma } from "@/lib/prisma";
import {
  canMutateCrmDeal,
  canReassignCrmDeal,
} from "@/lib/crm/scope";
import { listCommercialRoster } from "@/lib/crm/team";
import { formatContactLabel } from "@/lib/crm/contact-label";
import {
  formatXof,
  SOURCE_LABELS,
  STAGE_HINTS,
  STAGE_LABELS,
} from "@/lib/crm/labels";
import { CHANNEL_TYPE_LABELS } from "@/lib/crm/channels";
import { isTestOrgName } from "@/lib/crm/test-data";
import { isDevisSlaBreached } from "@/lib/crm/devis-sla";
import { startOfLocalDay } from "@/lib/crm/relance-buckets";
import {
  formatComMoney,
  INVOICE_STATUS_LABELS,
  QUOTE_STATUS_LABELS,
} from "@/lib/commercial/labels";
import { PageHeader } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";
import {
  APPOINTMENT_STATUS_LABELS,
  appointmentStatusTone,
  meetingTypeLabel,
} from "@/lib/crm/appointment-meta";
import { Surface } from "@/components/ui/surface";
import { Badge } from "@/components/ui/badge";
import { DetailHeroAmount } from "@/components/ui/detail-hero-amount";
import { ActionLink } from "@/components/ui/action-link";
import {
  detailActionBar,
  gridDetailSplit,
  gridHeroAmounts3,
} from "@/lib/ui/layout-grids";
import { ProspectDetailActions } from "@/components/crm/prospect-detail-actions";
import { AssignProspectForm } from "@/components/crm/assign-prospect-form";
import { AssignmentRequestForm } from "@/components/crm/assignment-request-form";
import { RelanceCountBadge } from "@/components/crm/relance-count-badge";
import { ActivityJournalActions } from "@/components/crm/activity-journal-actions";
import { OriginChip } from "@/components/crm/origin-chip";
import { OfferConfigBadges } from "@/components/crm/offer-config-badges";
import { SocialNetworkBadges } from "@/components/crm/social-network-badges";
import { ProspectHardDeleteControl } from "@/components/crm/prospect-hard-delete";
import { ProspectSuiviSection } from "@/components/crm/prospect-suivi-section";
import { ProspectDocsCard } from "@/components/crm/prospect-docs-card";
import { listProspectDocuments } from "@/lib/crm/ged-prospect";
import { countOutreachActivities } from "@/lib/crm/follow-up-count";
import { loadProspectLinkedEntities } from "@/lib/crm/prospect-linked-entities";
import {
  buildProspectTimeline,
  collectOwnerIdsFromActivityBodies,
  timelineKindLabel,
} from "@/lib/crm/prospect-timeline";
import { normalizeUiStage } from "@/lib/crm/guide-rules";
import { DocPdfThumb } from "@/components/commercial/doc-pdf-thumb";
import { COM_DOCS_GATED } from "@/lib/commercial/gates";
import { cn, fullName } from "@/lib/utils";

const SCRIPT_CHANNELS = new Set([
  "INSTAGRAM",
  "LINKEDIN",
  "WHATSAPP",
  "EMAIL",
  "TELEPHONE",
]);

function buildScriptsHref(opts: {
  source: string | null | undefined;
  prenom?: string | null;
  entreprise: string;
  offre?: string | null;
  secteur?: string | null;
  ville?: string | null;
}): string {
  const q = new URLSearchParams();
  const source = opts.source ?? "";
  if (SCRIPT_CHANNELS.has(source)) q.set("canal", source);
  if (opts.prenom) q.set("prenom", opts.prenom);
  if (opts.entreprise) q.set("entreprise", opts.entreprise);
  if (opts.offre) q.set("offre", opts.offre);
  if (opts.secteur) q.set("secteur", opts.secteur);
  if (opts.ville) q.set("ville", opts.ville);
  if (source && source in SOURCE_LABELS) {
    q.set("source", SOURCE_LABELS[source as keyof typeof SOURCE_LABELS]);
  }
  const qs = q.toString();
  return qs ? `/crm/scripts?${qs}` : "/crm/scripts";
}

export const metadata: Metadata = { title: "Fiche prospect" };

function stageTone(
  stage: string,
): "muted" | "success" | "coral" | "blue" | "ink" {
  if (stage === "GAGNE") return "success";
  if (stage === "PERDU") return "coral";
  if (stage === "CLOTURE") return "ink";
  if (stage === "INTERESSE" || stage === "DEVIS_ENVOYE") return "blue";
  return "muted";
}

function Section({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <Surface className={cn("p-5 sm:p-6", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight text-msk-ink">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </Surface>
  );
}

function MetaItem({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-msk-ink/35">
        {label}
      </p>
      <div className="mt-1 text-sm text-msk-ink">{children}</div>
    </div>
  );
}

export default async function CrmProspectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!hasPermission(user, "crm.access")) redirect("/accueil");
  const { id } = await params;

  const deal = await prisma.crmOpportunity.findUnique({
    where: { id },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          sector: true,
          city: true,
          country: true,
          website: true,
          instagramUrl: true,
          linkedinUrl: true,
          tiktokUrl: true,
          facebookUrl: true,
          whatsappUrl: true,
          notes: true,
          contacts: {
            orderBy: [{ isPrimary: "desc" }, { lastName: "asc" }],
            select: {
              id: true,
              firstName: true,
              lastName: true,
              jobTitle: true,
              phone: true,
              email: true,
              isPrimary: true,
              channels: {
                orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
                select: {
                  id: true,
                  type: true,
                  value: true,
                  isPrimary: true,
                },
              },
            },
          },
        },
      },
      catalogOffer: {
        select: {
          id: true,
          name: true,
          sku: true,
          priceXof: true,
          floorPriceXof: true,
        },
      },
      opportunityOffers: {
        orderBy: { sortOrder: "asc" },
        include: {
          catalogOffer: {
            select: {
              id: true,
              name: true,
              sku: true,
              priceXof: true,
              floorPriceXof: true,
            },
          },
        },
      },
      owner: { select: { firstName: true, lastName: true, id: true } },
      createdBy: { select: { firstName: true, lastName: true } },
      activities: {
        orderBy: { occurredAt: "desc" },
        take: 100,
        include: {
          actor: { select: { firstName: true, lastName: true } },
        },
      },
      tasks: {
        where: { status: "OPEN" },
        orderBy: { dueAt: "asc" },
        take: 8,
        select: { id: true, title: true, dueAt: true },
      },
      appointments: {
        orderBy: { startsAt: "desc" },
        take: 10,
        include: {
          assignee: { select: { firstName: true, lastName: true } },
        },
      },
      comQuotes: {
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          number: true,
          draftCode: true,
          status: true,
          currency: true,
          totalTtc: true,
          gedDocumentId: true,
          invoices: {
            take: 3,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              number: true,
              draftCode: true,
              status: true,
              currency: true,
              totalTtc: true,
            },
          },
        },
      },
    },
  });
  if (!deal) notFound();

  /** LOT-E : lecture partagée — tout crm.access peut ouvrir la fiche. */
  if (!hasPermission(user, "crm.access") && !user.isSuperAdmin) {
    redirect("/crm/prospects");
  }

  const outreachCount = await countOutreachActivities(deal.id);
  const linkedEntities = await loadProspectLinkedEntities(deal.id);
  const prospectDocs = await listProspectDocuments(deal.id);

  const pendingAssignment = await prisma.crmAssignmentRequest.findFirst({
    where: {
      opportunityId: deal.id,
      requesterId: user.id,
      status: "PENDING",
    },
    select: { id: true },
  });

  const canMutate = canMutateCrmDeal(user, deal.ownerId);
  const canEdit =
    canMutate &&
    (user.isSuperAdmin || hasPermission(user, "crm.prospect.edit_own"));
  const canReassign = canReassignCrmDeal(user);
  const canDeleteProspect = hasPermission(user, "crm.prospect.delete");

  const linkedClient = await prisma.comClient.findFirst({
    where: {
      OR: [
        { sourceOpportunityId: deal.id },
        { crmOrganizationId: deal.organizationId },
      ],
    },
    select: { id: true, name: true, includeTravelDefault: true },
  });

  const canCreateQuote =
    canMutate && hasPermission(user, "com.devis.create");
  const canManageClients =
    canMutate && hasPermission(user, "com.clients.manage");

  const [catalogOffers, quoteDocs] = await Promise.all([
    canCreateQuote
      ? prisma.catalogOffer.findMany({
          where: { active: true },
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            name: true,
            sku: true,
            priceXof: true,
            floorPriceXof: true,
            billing: true,
          },
        })
      : Promise.resolve([]),
    deal.comQuotes.some((q) => q.gedDocumentId)
      ? prisma.document.findMany({
          where: {
            id: {
              in: deal.comQuotes
                .map((q) => q.gedDocumentId)
                .filter((x): x is string => Boolean(x)),
            },
          },
          select: {
            id: true,
            originalName: true,
            mime: true,
            size: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const docById = new Map(quoteDocs.map((d) => [d.id, d]));

  const lastActivity = deal.activities[0];
  const sod = startOfLocalDay(new Date());
  const overdue =
    deal.followUpAt != null &&
    deal.followUpAt < sod &&
    deal.stage !== "GAGNE" &&
    deal.stage !== "PERDU" &&
    deal.stage !== "CLOTURE";
  const uiStage = normalizeUiStage(deal.stage);
  const devisDue = isDevisSlaBreached({
    stage: deal.stage,
    interestedAt: deal.interestedAt,
    updatedAt: deal.updatedAt,
    quoteCount: deal.comQuotes.length,
  });
  const sameOwnerAsCreator = deal.ownerId === deal.createdById;

  const legacyOwnerIds = collectOwnerIdsFromActivityBodies(
    deal.activities.map((a) => a.body),
  );
  const ownerNameById = new Map<string, string>();
  if (legacyOwnerIds.length > 0) {
    const legacyOwners = await prisma.user.findMany({
      where: { id: { in: legacyOwnerIds } },
      select: { id: true, firstName: true, lastName: true },
    });
    for (const u of legacyOwners) {
      ownerNameById.set(u.id, fullName(u.firstName, u.lastName));
    }
  }

  const journalEntries = buildProspectTimeline({
    activities: deal.activities,
    deal: {
      id: deal.id,
      createdAt: deal.createdAt,
      createdBy: deal.createdBy,
    },
    ownerNameById,
  });

  const canLog =
    canMutate && hasPermission(user, "crm.activity.log");
  const showHeroQuickActions = canEdit || canReassign || canDeleteProspect;
  const showActionToolbar =
    canEdit ||
    canLog ||
    hasPermission(user, "crm.scripts.view") ||
    canCreateQuote ||
    canManageClients;
  const requireFollowUp =
    deal.followUpAt == null &&
    uiStage !== "NOUVEAU" &&
    uiStage !== "GAGNE" &&
    uiStage !== "PERDU" &&
    uiStage !== "CLOTURE";
  const readOnlyShared = !canMutate;

  const reassignCandidates = canReassign
    ? (
        await listCommercialRoster({ mode: "assign", extraIds: [user.id] })
      ).map((u) => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
      }))
    : [];

  const quotePrefill = (() => {
    const seen = new Set<string>();
    const rows = [
      ...deal.opportunityOffers.map((o) => o.catalogOffer),
      ...(deal.catalogOffer ? [deal.catalogOffer] : []),
    ].filter((o) => {
      if (!("priceXof" in o)) return false;
      if (seen.has(o.id)) return false;
      seen.add(o.id);
      return true;
    }) as {
      id: string;
      name: string;
      sku: string;
      priceXof: number | null;
    }[];
    if (rows.length === 0) return undefined;
    return rows.map((o) => ({
      label: `${o.sku} · ${o.name}`,
      qty: 1,
      unitPrice: o.priceXof ?? 0,
      catalogOfferId: o.id,
    }));
  })();

  const quoteClients = linkedClient
    ? [
        {
          id: linkedClient.id,
          name: linkedClient.name,
          includeTravelDefault: linkedClient.includeTravelDefault,
        },
      ]
    : [];

  const primaryContact = deal.organization.contacts[0] ?? null;
  const primaryContactLabel = primaryContact
    ? formatContactLabel(primaryContact.firstName, primaryContact.lastName)
    : null;
  const offerName =
    deal.opportunityOffers[0]?.catalogOffer.name ??
    deal.catalogOffer?.name ??
    deal.offerLabel ??
    null;
  const offerPrice =
    deal.opportunityOffers[0]?.catalogOffer.priceXof ??
    deal.catalogOffer?.priceXof ??
    null;
  const location = [deal.organization.city, deal.organization.country]
    .filter(Boolean)
    .join(", ");
  const followUpLabel = deal.followUpAt
    ? deal.followUpAt.toLocaleDateString("fr-FR")
    : "—";

  return (
    <PageShell>
      <PageHeader
        title={deal.organization.name}
        hideTitle
        description={
          deal.title !== deal.organization.name
            ? deal.title
            : "Prospect — suivi commercial"
        }
        backHref="/crm/prospects"
        backLabel="Retour aux prospects"
        breadcrumbs={[
          { label: "Commercial", href: "/commercial" },
          { label: "Prospects", href: "/crm/prospects" },
          { label: deal.organization.name },
        ]}
      />

      <Surface className="mb-5 overflow-hidden p-0">
        <div className="border-b border-msk-ink/6 bg-gradient-to-br from-msk-blue/6 via-white to-msk-chalk/80 px-5 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-msk-blue/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-caps text-msk-blue">
                  <Layers className="size-3.5" aria-hidden />
                  Prospect
                </span>
                <Badge tone={stageTone(uiStage)}>{STAGE_LABELS[uiStage]}</Badge>
                <RelanceCountBadge count={outreachCount} />
                {linkedClient ? (
                  <Badge tone="success">Client commercial</Badge>
                ) : null}
                {isTestOrgName(deal.organization.name) ? (
                  <Badge tone="coral">Jeu d’essai</Badge>
                ) : null}
                {overdue ? (
                  <Badge tone="coral">Relance en retard</Badge>
                ) : null}
              </div>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-msk-blue shadow-sm ring-1 ring-msk-ink/6">
                  <Building2 className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-caps text-msk-ink/40">
                    Entreprise
                  </p>
                  <h1 className="truncate text-2xl font-semibold tracking-tight text-msk-ink sm:text-3xl">
                    {deal.organization.name}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-msk-ink/55">
                    {primaryContactLabel ? (
                      <span className="inline-flex items-center gap-1">
                        <UserRound
                          className="size-3.5 opacity-50"
                          aria-hidden
                        />
                        {primaryContactLabel}
                      </span>
                    ) : null}
                    {primaryContact?.phone ? (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="size-3.5 opacity-50" aria-hidden />
                        {primaryContact.phone}
                      </span>
                    ) : null}
                    {primaryContact?.email ? (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="size-3.5 opacity-50" aria-hidden />
                        {primaryContact.email}
                      </span>
                    ) : null}
                    {location ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5 opacity-50" aria-hidden />
                        {location}
                      </span>
                    ) : null}
                    {deal.organization.sector ? (
                      <span>{deal.organization.sector}</span>
                    ) : null}
                    <span className="text-msk-ink/45">
                      Suivi par {deal.owner.firstName} {deal.owner.lastName}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex w-full min-w-0 flex-col gap-2.5 @3xl:w-auto @3xl:shrink-0">
              <div className={gridHeroAmounts3}>
                <DetailHeroAmount
                  label="Budget"
                  value={
                    deal.budgetXof != null ? formatXof(deal.budgetXof) : "—"
                  }
                />
                <DetailHeroAmount
                  label="Offre"
                  value={
                    offerPrice != null
                      ? formatXof(offerPrice)
                      : offerName
                        ? "Sans montant"
                        : "—"
                  }
                />
                <DetailHeroAmount
                  label="Relance"
                  value={followUpLabel}
                  emphasize={overdue}
                />
              </div>

              {showHeroQuickActions ? (
                <div
                  className="flex items-center justify-end gap-1.5"
                  aria-label="Actions rapides du dossier"
                >
                  {canEdit ? (
                    <Link
                      prefetch={false}
                      href={`/crm/prospects/${deal.id}/edit`}
                      aria-label="Modifier le prospect"
                      title="Modifier"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-msk-ink/12 bg-white text-msk-ink/70 transition hover:border-msk-blue/30 hover:bg-msk-chalk hover:text-msk-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-msk-blue/30"
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </Link>
                  ) : null}
                  {canReassign ? (
                    <AssignProspectForm
                      commercials={reassignCandidates}
                      opportunityId={deal.id}
                      currentOwnerId={deal.ownerId}
                      prospects={[
                        {
                          id: deal.id,
                          label: deal.organization.name,
                          ownerId: deal.ownerId,
                          ownerLabel: `${deal.owner.firstName} ${deal.owner.lastName}`,
                        },
                      ]}
                      triggerLabel="Affecter"
                      iconOnly
                    />
                  ) : null}
                  {canDeleteProspect ? (
                    <ProspectHardDeleteControl
                      opportunityId={deal.id}
                      entityLabel={deal.organization.name}
                      iconOnly
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {(offerName || deal.followUpAt) && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-msk-ink/50">
              {offerName ? (
                <span className="inline-flex items-center gap-1">
                  <Layers className="size-3.5 opacity-50" aria-hidden />
                  {offerName}
                </span>
              ) : null}
              {deal.followUpAt ? (
                <span
                  className={`inline-flex items-center gap-1 ${
                    overdue ? "font-medium text-msk-coral" : ""
                  }`}
                >
                  <CalendarClock className="size-3.5 opacity-50" aria-hidden />
                  Prochaine relance {followUpLabel}
                  {overdue ? " · en retard" : ""}
                </span>
              ) : null}
            </p>
          )}
        </div>
      </Surface>

      {/* Barre d’actions métier — outils à gauche, pipeline/conversion à droite. */}
      {showActionToolbar ? (
        <Surface className={cn(detailActionBar, "p-3 sm:p-4")}>
          <div className="flex flex-wrap items-center gap-2">
            {hasPermission(user, "crm.scripts.view") ? (
              <ActionLink
                href={buildScriptsHref({
                  source: deal.source,
                  prenom: formatContactLabel(
                    deal.organization.contacts[0]?.firstName ?? null,
                    deal.organization.contacts[0]?.lastName ?? null,
                  )?.split(/\s+/)[0] ?? null,
                  entreprise: deal.organization.name,
                  offre:
                    deal.opportunityOffers[0]?.catalogOffer.name ??
                    deal.catalogOffer?.name ??
                    null,
                  secteur: deal.organization.sector,
                  ville: deal.organization.city,
                })}
                icon={MessageSquareText}
                variant="secondary"
              >
                Scripts
              </ActionLink>
            ) : null}
            {canLog ? (
              <ActionLink
                href={`/crm/rdv/nouveau?opportunityId=${deal.id}`}
                icon={CalendarPlus}
                variant="secondary"
              >
                Planifier un RDV
              </ActionLink>
            ) : null}
          </div>

          <ProspectDetailActions
            opportunityId={deal.id}
            stage={deal.stage}
            activityCount={outreachCount}
            hasFollowUp={deal.followUpAt != null}
            linked={linkedEntities}
            canEditStage={canEdit}
            canLogActivity={canLog}
            requireFollowUp={requireFollowUp}
            quote={{
              existingQuoteId: deal.comQuotes[0]?.id ?? null,
              existingClientId: linkedClient?.id,
              canCreateQuote,
              canManageClients,
              clients: quoteClients,
              offers: catalogOffers,
              initialLines: quotePrefill,
              defaultObject: `Proposition — ${deal.organization.name}`,
            }}
          />
        </Surface>
      ) : null}

      {uiStage === "QUALIFICATION" && STAGE_HINTS.QUALIFICATION ? (
        <p className="rounded-xl border border-msk-blue/15 bg-msk-blue/4 px-4 py-2.5 text-sm text-msk-ink/65">
          {STAGE_HINTS.QUALIFICATION}
        </p>
      ) : null}

      {deal.stage === "CLOTURE" && deal.closeNote ? (
        <Surface className="border border-msk-ink/12 bg-msk-chalk/60 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-msk-ink">
              Dossier clôturé
            </p>
            {deal.closedAt ? (
              <span className="text-xs text-msk-ink/50">
                le {deal.closedAt.toLocaleDateString("fr-FR")}
              </span>
            ) : null}
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-msk-ink/80">
            {deal.closeNote}
          </p>
        </Surface>
      ) : null}

      {readOnlyShared ? (
        <Surface className="border border-msk-ink/10 bg-msk-chalk/50 px-5 py-3.5">
          <p className="text-sm font-semibold text-msk-ink">
            Lecture seule — suivi par {deal.owner.firstName}{" "}
            {deal.owner.lastName}
          </p>
          <p className="mt-0.5 text-xs text-msk-ink/55">
            Vous voyez ce prospect pour éviter les doublons. Pour journaliser ou
            modifier, demandez le suivi — la Direction / Admin CRM traitera
            dans{" "}
            <span className="font-medium text-msk-ink/70">Affectations</span>.
          </p>
          {!linkedClient ? (
            <AssignmentRequestForm
              opportunityId={deal.id}
              alreadyPending={Boolean(pendingAssignment)}
            />
          ) : null}
        </Surface>
      ) : null}

      {linkedClient ? (
        <Surface className="flex flex-wrap items-center justify-between gap-3 border border-msk-blue/20 bg-msk-blue/4 px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-msk-ink">
              Ce prospect est un client commercial
            </p>
            <p className="mt-0.5 text-xs text-msk-ink/55">
              Dossier lié — pas de double saisie. Statut CRM attendu : Client.
            </p>
          </div>
          <Link
            prefetch={false}
            href={`/commercial/clients/${linkedClient.id}`}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-msk-blue px-3 text-sm font-medium text-white transition hover:bg-msk-blue/90"
          >
            Ouvrir la fiche client
          </Link>
        </Surface>
      ) : null}

      {/* Bandeau identité — origine explicite + méta sans doublons */}
      <Surface className="overflow-hidden p-0">
        <div className={gridDetailSplit}>
          <div className="space-y-4 border-b border-msk-ink/6 p-5 sm:p-6 @3xl:border-b-0 @3xl:border-r">
            <div className="flex flex-wrap items-center gap-3">
              <OriginChip source={deal.source} />
              {deal.budgetXof != null ? (
                <div className="inline-flex flex-col rounded-xl border border-msk-ink/8 bg-msk-chalk/40 px-3 py-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-msk-ink/40">
                    Budget estimé
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-msk-ink">
                    {formatXof(deal.budgetXof)}
                  </span>
                </div>
              ) : null}
            </div>
            <dl className="grid min-w-0 gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))]">
              <MetaItem label="Suivi par">
                {deal.owner.firstName} {deal.owner.lastName}
              </MetaItem>
              <MetaItem label="Créé">
                {deal.createdAt.toLocaleDateString("fr-FR")}
                {!sameOwnerAsCreator ? (
                  <span className="text-msk-ink/50">
                    {" "}
                    · {deal.createdBy.firstName} {deal.createdBy.lastName}
                  </span>
                ) : null}
              </MetaItem>
              <MetaItem label="Prochaine action">
                {deal.nextAction || "—"}
              </MetaItem>
              <MetaItem label="Relance">
                <span
                  className={cn(
                    overdue && "font-semibold text-msk-coral",
                  )}
                >
                  {deal.followUpAt
                    ? deal.followUpAt.toLocaleDateString("fr-FR")
                    : "—"}
                  {overdue ? " · retard" : ""}
                </span>
              </MetaItem>
            </dl>
          </div>

          <div className="bg-msk-chalk/40 p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-msk-ink/35">
              Contacts
            </p>
            {deal.organization.contacts.length === 0 ? (
              <p className="mt-3 text-sm text-msk-ink/40">Aucun contact</p>
            ) : (
              <ul className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-1">
                {deal.organization.contacts.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-xl border border-msk-ink/6 bg-white/80 px-3 py-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-msk-ink">
                        <UserRound
                          className="h-3.5 w-3.5 shrink-0 text-msk-blue"
                          aria-hidden
                        />
                        {formatContactLabel(c.firstName, c.lastName) ?? "—"}
                      </p>
                      {c.isPrimary ? (
                        <Badge tone="blue">Principal</Badge>
                      ) : null}
                    </div>
                    {formatContactLabel(c.jobTitle, null) ? (
                      <p className="mt-0.5 text-xs font-medium text-msk-ink/55">
                        {formatContactLabel(c.jobTitle, null)}
                      </p>
                    ) : null}
                    {c.channels.length > 0 ? (
                      <ul className="mt-2 space-y-1">
                        {c.channels.map((ch) => (
                          <li
                            key={ch.id}
                            className="flex flex-wrap items-center gap-1.5 text-xs text-msk-ink/65"
                          >
                            <span className="font-medium text-msk-ink/45">
                              {CHANNEL_TYPE_LABELS[ch.type]}
                            </span>
                            {ch.type === "EMAIL" ? (
                              <a
                                href={`mailto:${ch.value}`}
                                className="text-msk-blue hover:underline"
                              >
                                {ch.value}
                              </a>
                            ) : ch.type === "PHONE" ||
                              ch.type === "WHATSAPP" ? (
                              <a
                                href={`tel:${ch.value}`}
                                className="text-msk-blue hover:underline"
                              >
                                {ch.value}
                              </a>
                            ) : (
                              <span>{ch.value}</span>
                            )}
                            {ch.isPrimary ? (
                              <Badge tone="muted">Principal</Badge>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="mt-1.5 flex flex-col gap-1 text-xs">
                        {c.phone ? (
                          <a
                            href={`tel:${c.phone}`}
                            className="inline-flex items-center gap-1.5 text-msk-blue hover:underline"
                          >
                            <Phone className="h-3 w-3" aria-hidden />
                            {c.phone}
                          </a>
                        ) : null}
                        {c.email ? (
                          <a
                            href={`mailto:${c.email}`}
                            className="inline-flex items-center gap-1.5 text-msk-blue hover:underline"
                          >
                            <Mail className="h-3 w-3" aria-hidden />
                            {c.email}
                          </a>
                        ) : null}
                        {!c.phone && !c.email ? (
                          <span className="text-msk-ink/40">—</span>
                        ) : null}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Surface>

      {devisDue ? (
        <Surface className="border-msk-coral/30 bg-msk-coral/4 p-4 sm:p-5">
          <p className="text-sm font-semibold text-msk-coral">
            Devis à préparer sous 24 h
          </p>
          <p className="mt-1 text-sm text-msk-ink/70">
            Prospect Intéressé sans devis lié. Créez le client commercial puis le
            devis, ou envoyez la proposition dès maintenant.
          </p>
        </Surface>
      ) : null}

      {/* Grille plein largeur */}
      <div className="grid items-start gap-4 @xl:grid-cols-12">
        <div className="@xl:col-span-7">
          <Section title="Entreprise & notes">
            <div className="grid gap-6 @md:grid-cols-12">
              <div className="@md:col-span-5">
                <ul className="space-y-3.5 text-sm text-msk-ink">
                  <li className="flex gap-2.5">
                    <Building2
                      className="mt-0.5 h-4 w-4 shrink-0 text-msk-ink/35"
                      aria-hidden
                    />
                    <span>
                      <span className="font-medium">
                        {deal.organization.name}
                      </span>
                      {deal.organization.sector ? (
                        <span className="block text-msk-ink/50">
                          {deal.organization.sector}
                        </span>
                      ) : null}
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-msk-ink/35"
                      aria-hidden
                    />
                    <span>
                      {[deal.organization.city, deal.organization.country]
                        .filter(Boolean)
                        .join(" · ") || "Ville non renseignée"}
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <Globe2
                      className="mt-0.5 h-4 w-4 shrink-0 text-msk-ink/35"
                      aria-hidden
                    />
                    {deal.organization.website ? (
                      <a
                        href={deal.organization.website}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-msk-blue hover:underline"
                      >
                        {deal.organization.website}
                      </a>
                    ) : (
                      <span className="text-msk-ink/40">Pas de site web</span>
                    )}
                  </li>
                  <li className="border-t border-msk-ink/6 pt-3.5">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-msk-ink/35">
                      Réseaux sociaux
                    </p>
                    <SocialNetworkBadges
                      urls={{
                        instagramUrl: deal.organization.instagramUrl,
                        linkedinUrl: deal.organization.linkedinUrl,
                        tiktokUrl: deal.organization.tiktokUrl,
                        facebookUrl: deal.organization.facebookUrl,
                        whatsappUrl: deal.organization.whatsappUrl,
                      }}
                      emptyLabel="Aucun réseau — ajoutez via Modifier."
                    />
                  </li>
                </ul>
              </div>
              <div className="border-t border-msk-ink/6 pt-5 @md:col-span-7 @md:border-l @md:border-t-0 @md:pl-6 @md:pt-0">
                <div className="mb-2 flex items-center gap-2">
                  <MessageSquareText
                    className="h-4 w-4 text-msk-ink/30"
                    aria-hidden
                  />
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-msk-ink/35">
                    Notes
                  </p>
                </div>
                {deal.organization.notes ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-msk-ink/80">
                    {deal.organization.notes}
                  </p>
                ) : (
                  <p className="text-sm text-msk-ink/40">
                    Aucune note — utile pour situer l’activité, le contexte ou
                    les échanges longs. Saisissez-la via Modifier.
                  </p>
                )}
              </div>
            </div>
          </Section>
        </div>

        <div className="@xl:col-span-5">
          <Section title="Suivi">
            <ProspectSuiviSection
              lastActivity={lastActivity}
              nextAction={deal.nextAction}
              followUpAt={deal.followUpAt}
              followUpOverdue={overdue}
              probability={deal.probability}
              expectedCloseAt={deal.expectedCloseAt}
              stage={deal.stage}
              tasks={deal.tasks}
              canMutate={canMutate}
              opportunityId={deal.id}
              orgName={deal.organization.name}
            />
          </Section>
        </div>

        <div className="@xl:col-span-6">
          <Section title="Offres proposées">
            {deal.opportunityOffers.length === 0 && !deal.catalogOffer ? (
              <p className="text-sm text-msk-ink/40">
                Aucune offre liée — ajoutez-en lors d’une prochaine mise à jour.
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {deal.opportunityOffers.length > 0
                  ? deal.opportunityOffers.map((link) => (
                      <li
                        key={link.id}
                        className="rounded-2xl border border-msk-ink/8 bg-white p-4 shadow-sm"
                      >
                        <p className="text-sm font-semibold text-msk-ink">
                          {link.catalogOffer.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-msk-ink/40">
                          {link.catalogOffer.sku}
                        </p>
                        <OfferConfigBadges
                          sku={link.catalogOffer.sku}
                          config={
                            (link.config as Record<string, unknown>) ?? null
                          }
                        />
                      </li>
                    ))
                  : deal.catalogOffer ? (
                      <li className="rounded-2xl border border-msk-ink/8 bg-white p-4 text-sm font-medium text-msk-ink shadow-sm">
                        {deal.catalogOffer.name}
                      </li>
                    ) : null}
              </ul>
            )}
          </Section>
        </div>

        <div className="@xl:col-span-6">
          <ProspectDocsCard
            opportunityId={deal.id}
            offres={prospectDocs.offres}
            devis={prospectDocs.devis}
            canMutate={canMutate}
            legacyQuotes={
              !COM_DOCS_GATED && deal.comQuotes.length > 0 ? (
                <ul className="space-y-3">
                  {deal.comQuotes.map((q) => {
                    const doc = q.gedDocumentId
                      ? docById.get(q.gedDocumentId)
                      : null;
                    return (
                      <li
                        key={q.id}
                        className="flex flex-col gap-3 rounded-xl border border-msk-ink/8 bg-white p-3.5 sm:flex-row sm:items-start"
                      >
                        {doc ? (
                          <DocPdfThumb
                            documentId={doc.id}
                            title={
                              doc.originalName ||
                              q.number ||
                              q.draftCode ||
                              "Devis"
                            }
                            subtitle={`${QUOTE_STATUS_LABELS[q.status]} · ${formatComMoney(q.totalTtc, q.currency)}`}
                            className="max-w-36 shrink-0"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <Link
                            prefetch={false}
                            href={`/commercial/devis/${q.id}`}
                            className="text-sm font-semibold text-msk-blue hover:underline"
                          >
                            Devis {q.number || q.draftCode}
                          </Link>
                          <p className="mt-0.5 text-xs text-msk-ink/45">
                            {QUOTE_STATUS_LABELS[q.status]} ·{" "}
                            {formatComMoney(q.totalTtc, q.currency)}
                          </p>
                          {q.invoices.length > 0 ? (
                            <ul className="mt-2 space-y-1 border-t border-msk-ink/5 pt-2">
                              {q.invoices.map((inv) => (
                                <li
                                  key={inv.id}
                                  className="flex justify-between gap-2 text-xs"
                                >
                                  <Link
                                    prefetch={false}
                                    href={`/comptabilite/factures/${inv.id}`}
                                    className="text-msk-blue hover:underline"
                                  >
                                    Facture {inv.number}
                                  </Link>
                                  <span className="text-msk-ink/45">
                                    {INVOICE_STATUS_LABELS[inv.status]} ·{" "}
                                    {formatComMoney(inv.totalTtc, inv.currency)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : undefined
            }
          />
        </div>

        <div className="@xl:col-span-12">
          <Section
            title="Rendez-vous"
            action={
              canMutate ? (
                <Link
                  href={`/crm/rdv/nouveau?opportunityId=${deal.id}`}
                  className="inline-flex h-8 items-center rounded-lg bg-msk-blue px-3 text-xs font-medium text-white transition hover:bg-msk-blue/90"
                >
                  Planifier un RDV
                </Link>
              ) : undefined
            }
          >
            {deal.appointments.length === 0 ? (
              <p className="text-sm text-msk-ink/45">
                Aucun rendez-vous planifié pour ce prospect.
              </p>
            ) : (
              <ul className="divide-y divide-msk-ink/6">
                {deal.appointments.map((a) => {
                  const typeLabel = meetingTypeLabel(a.meetingType);
                  const isOverdue =
                    a.status === "SCHEDULED" && a.startsAt < new Date();
                  const preview =
                    a.status !== "SCHEDULED" ? a.outcomeNote : a.notes;
                  return (
                    <li
                      key={a.id}
                      className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between"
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
                        <p className="text-xs text-msk-ink/60">
                          <span className="tabular-nums">
                            {a.startsAt.toLocaleString("fr-FR", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {a.location ? ` · ${a.location}` : ""} ·{" "}
                          {a.assignee.firstName} {a.assignee.lastName}
                        </p>
                        {preview ? (
                          <p className="line-clamp-2 text-xs text-msk-ink/55">
                            {preview}
                          </p>
                        ) : null}
                      </div>
                      <Link
                        href={`/crm/rdv/${a.id}`}
                        className="shrink-0 text-xs font-medium text-msk-blue hover:underline"
                      >
                        Fiche RDV
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </div>

        <div className="@xl:col-span-12">
          <Section title="Historique & traçabilité">
            {journalEntries.length === 0 ? (
              <p className="text-sm text-msk-ink/40">
                Aucune activité — utilisez « Enregistrer une action ».
              </p>
            ) : (
              <ol className="relative space-y-0 border-l border-msk-blue/25 pl-5">
                {journalEntries.map((a) => (
                  <li key={a.id} className="relative pb-5 last:pb-0">
                    <span
                      className={cn(
                        "absolute -left-[1.41rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white shadow-sm",
                        a.kind === "rdv"
                          ? "bg-msk-blue"
                          : a.kind === "outreach"
                            ? "bg-msk-coral"
                            : a.kind === "creation"
                              ? "bg-msk-ink/40"
                              : "bg-msk-ink/25",
                      )}
                    />
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-msk-ink">
                          {a.summary}
                        </p>
                        {a.body ? (
                          <p className="mt-1 whitespace-pre-wrap text-sm text-msk-ink/60">
                            {a.body}
                          </p>
                        ) : null}
                        <p className="mt-1 text-xs text-msk-ink/40">
                          {timelineKindLabel(a.kind)} · {a.typeLabel} ·{" "}
                          {a.occurredAt.toLocaleString("fr-FR")} · {a.actorName}
                        </p>
                      </div>
                      {a.activityType && !a.locked ? (
                        <ActivityJournalActions
                          activityId={a.id}
                          opportunityId={deal.id}
                          type={a.activityType}
                          summary={a.summary}
                          occurredAt={a.occurredAt}
                          showFicheLink={false}
                          className="shrink-0"
                        />
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      </div>
    </PageShell>
  );
}
