import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { FolderOpen, Target } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import { prisma } from "@/lib/prisma";
import { dealOwnerScopeWhere } from "@/lib/crm/scope";
import {
  commercialTeamUserIds,
  injectOwnerIfMissing,
  listCommercialRoster,
  rosterToOwnerOptions,
} from "@/lib/crm/team";
import { STAGE_LABELS, STAGE_ORDER } from "@/lib/crm/labels";
import {
  buildGoalProgress,
  loadSummedOperationalGoalsForPeriod,
  resolveGoalsForPeriod,
} from "@/lib/crm/goals";
import {
  formatWeekRangeLabel,
  isoWeekNumber,
  listWeekOptions,
  parseWeekParam,
  weekEndFriday,
  weekEndSunday,
  weekStartIso,
  weekStartMonday,
} from "@/lib/crm/week";
import { computeWeekStats } from "@/lib/crm/week-stats";
import { PageHeader } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";
import { Surface } from "@/components/ui/surface";
import { StageDonutChart } from "@/components/crm/stage-donut-chart";
import { StageBarChart } from "@/components/crm/stage-bar-chart";
import { KpiRadial } from "@/components/crm/kpi-radial";
import { GoalsProgressStrip } from "@/components/crm/goals-progress-strip";
import { gridKpi4 } from "@/lib/ui/layout-grids";
import { ScopeFocusBanner } from "@/components/crm/scope-focus-banner";
import { CrmScopeBar } from "@/components/crm/crm-scope-bar";
import { ActionLink } from "@/components/ui/action-link";
import {
  buildCrmScopeHref,
  buildNouveauxProspectsHref,
  buildPortfolioProspectsHref,
  dateRangeFilter,
  normalizeSearchParams,
  parseCrmOwner,
  parseCrmPeriod,
  resolveCrmOwnerIds,
  resolveCrmScopeLens,
  showStockWidgets,
} from "@/lib/crm/scope-period";
import { CrmScopeContext } from "@/components/crm/crm-scope-context";

export const metadata: Metadata = { title: "Rapport commercial" };

export default async function CrmRapportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const user = await requireUser();
  if (!hasPermission(user, "crm.access")) redirect("/accueil");

  const rawSp = await searchParams;
  const sp = normalizeSearchParams(rawSp);
  const teamIds = await commercialTeamUserIds();
  const canGlobal =
    user.isSuperAdmin || hasPermission(user, "crm.reports.global");

  const memberIds = [...new Set([user.id, ...teamIds])];
  /** Rapport = semaine uniquement (ignore periode héritée d’un autre écran). */
  const period = parseCrmPeriod({
    semaine: sp.semaine,
    periode: "semaine",
  });
  const lens = resolveCrmScopeLens(period);
  const showStocks = showStockWidgets(lens);
  const ownerScope = parseCrmOwner(sp, user, memberIds);
  let owners = canGlobal
    ? rosterToOwnerOptions(
        await listCommercialRoster({ mode: "filter", extraIds: [user.id] }),
      )
    : [];
  if (canGlobal) {
    owners = await injectOwnerIfMissing(owners, ownerScope.ownerId);
  }

  /** `all` = équipe · uuid = collab · self si pas Direction. */
  const scopeMode: "all" | "user" =
    canGlobal && !ownerScope.ownerId ? "all" : "user";
  const focusOwnerId: string | null = canGlobal
    ? ownerScope.ownerId
    : user.id;

  const weeks = listWeekOptions({
    fromYear: new Date().getFullYear() - 1,
  });
  const weekValues = new Set(weeks.map((w) => w.value));
  const weekStart = (() => {
    const parsed = parseWeekParam(period.semaine);
    const iso = weekStartIso(parsed);
    if (weekValues.has(iso)) return parsed;
    return weekStartMonday();
  })();
  const weekIso = weekStartIso(weekStart);
  const weekFri = weekEndFriday(weekStart);
  const weekSun = weekEndSunday(weekStart);

  const statsOwnerIds = resolveCrmOwnerIds({
    ownerId: ownerScope.ownerId,
    canFilterOwners: canGlobal,
    memberIds,
    userId: user.id,
  });

  const baseDealWhere = {
    ...dealOwnerScopeWhere(user, teamIds),
    ownerId: { in: statsOwnerIds },
  };

  // Séquentiel — pool Prisma connection_limit=1
  const goals =
    scopeMode === "all"
      ? await loadSummedOperationalGoalsForPeriod(
          (
            await listCommercialRoster({
              mode: "assign",
              extraIds: [user.id],
            })
          ).map((m) => m.id),
          period,
        )
      : await resolveGoalsForPeriod(focusOwnerId!, period);
  const weekStats = await computeWeekStats(statsOwnerIds, weekStart);
  const occurredBetween = dateRangeFilter(weekStart, weekSun);
  const wonAgg = await prisma.crmOpportunity.aggregate({
    where: {
      ownerId: { in: statsOwnerIds },
      stage: "GAGNE",
      OR: [
        { wonAt: occurredBetween },
        { wonAt: null, updatedAt: occurredBetween },
      ],
    },
    _count: { _all: true },
  });
  const clientsGagnesCount = wonAgg._count._all;
  const deals = showStocks
    ? await prisma.crmOpportunity.findMany({
        where: baseDealWhere,
        select: { stage: true, createdAt: true },
      })
    : [];

  const byStage = STAGE_ORDER.map((stage) => ({
    stage,
    key: stage.toLowerCase(),
    statut: STAGE_LABELS[stage],
    count: deals.filter((d) =>
      stage === "DEVIS_ENVOYE"
        ? d.stage === "DEVIS_ENVOYE" || d.stage === "NEGOCIATION"
        : d.stage === stage,
    ).length,
  }));

  const totalDossiers = byStage.reduce((a, b) => a + b.count, 0);

  // 4 semaines glissantes se terminant à la semaine sélectionnée (règle métier inchangée)
  const weekBars: { statut: string; count: number }[] = [];
  for (let i = 3; i >= 0; i--) {
    const start = new Date(weekStart);
    start.setUTCDate(start.getUTCDate() - i * 7);
    const end = weekEndSunday(start);
    const count = await prisma.crmOpportunity.count({
      where: {
        ownerId: { in: statsOwnerIds },
        createdAt: { gte: start, lte: end },
      },
    });
    weekBars.push({ statut: `S${isoWeekNumber(start)}`, count });
  }
  const weekBarsTotal = weekBars.reduce((a, b) => a + b.count, 0);
  const weekBarsFirst = weekBars[0]?.statut ?? "";
  const weekBarsLast = weekBars[weekBars.length - 1]?.statut ?? "";

  const goalProgress = buildGoalProgress(goals, weekStats);

  const scopeLabel =
    scopeMode === "all"
      ? "Toute l’équipe"
      : (owners.find((o) => o.value === focusOwnerId)?.label ??
        (focusOwnerId === user.id
          ? `${user.firstName} ${user.lastName}`
          : "Collaborateur"));

  const rangeLabel = formatWeekRangeLabel(weekStart);
  const isCurrentWeek = weekIso === weekStartIso(weekStartMonday());

  const clearHref = (() => {
    const p = new URLSearchParams();
    if (!isCurrentWeek) p.set("semaine", weekIso);
    const s = p.toString();
    return s ? `/crm/rapport-semaine?${s}` : "/crm/rapport-semaine";
  })();

  const objectifsHref = canGlobal
    ? scopeMode === "user" && focusOwnerId
      ? `/crm/objectifs/assigner/${focusOwnerId}`
      : "/crm/objectifs/assigner"
    : "/crm/objectifs";

  const resetLiveHref = buildCrmScopeHref("/crm/rapport-semaine", {
    period: parseCrmPeriod({ periode: "semaine" }),
    ownerId: focusOwnerId,
    canFilterOwners: canGlobal,
  });
  const focusCollab = Boolean(
    canGlobal && scopeMode === "user" && focusOwnerId,
  );
  const clientsGagnesHref = buildCrmScopeHref("/commercial/clients", {
    period,
    ownerId: focusOwnerId,
    canFilterOwners: canGlobal,
    forcePeriod: true,
    keep: { event: "gagnes" },
  });

  const kpiGrid = (
    <div className={gridKpi4}>
      <Link
        prefetch={false}
        href={buildNouveauxProspectsHref({
          period,
          ownerId: focusOwnerId,
          canFilterOwners: canGlobal,
        })}
        className="block rounded-xl transition hover:ring-2 hover:ring-msk-blue/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-msk-blue/40"
      >
        <KpiRadial
          label="Prospects créés"
          value={weekStats.newProspects}
          target={goals.NEW_PROSPECTS}
        />
      </Link>
      <KpiRadial
        label="Premiers contacts"
        value={weekStats.firstContacts}
        target={goals.FIRST_CONTACTS}
      />
      <KpiRadial
        label="Relances faites"
        value={weekStats.relancesJournalisees}
        hint="actions de suivi (hors notes)"
      />
      <Link
        prefetch={false}
        href={clientsGagnesHref}
        className="block rounded-xl transition hover:ring-2 hover:ring-msk-blue/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-msk-blue/40"
      >
        <KpiRadial label="Clients gagnés" value={clientsGagnesCount} />
      </Link>
    </div>
  );

  const scopeKey = `${weekIso}:${scopeMode}:${focusOwnerId ?? "all"}`;

  return (
    <PageShell key={scopeKey}>
      <PageHeader
        title="Rapport"
        description={`Activité CRM · ${scopeLabel} · ${rangeLabel}${isCurrentWeek ? " (semaine actuelle)" : ""}.`}
        backHref="/commercial"
        backLabel="Retour Commercial"
        breadcrumbs={[{ label: "Commercial", href: "/commercial" }]}
      />

      <CrmScopeBar
        mode="semaine"
        semaine={weekIso}
        mois={period.mois}
        on={period.on}
        from={period.fromIso}
        to={period.toIso}
        weeks={weeks}
        ownerId={scopeMode === "all" ? null : focusOwnerId}
        owners={owners}
        canFilterOwners={canGlobal}
        periodLabel={rangeLabel}
        periodModes={["semaine"]}
        lens={lens}
      />

      {focusCollab ? (
        <ScopeFocusBanner
          label={scopeLabel}
          periodLabel={rangeLabel}
          lens={lens}
          clearHref={clearHref}
          clearAriaLabel="Voir toute l’équipe"
          resetHref={resetLiveHref}
          actions={
            <ActionLink
              href={buildPortfolioProspectsHref({
                period,
                ownerId: focusOwnerId,
                canFilterOwners: canGlobal,
              })}
              icon={FolderOpen}
              variant="secondary"
              size="sm"
            >
              Prospects
            </ActionLink>
          }
        >
          {kpiGrid}
        </ScopeFocusBanner>
      ) : (
        <>
          <CrmScopeContext
            lens={lens}
            periodLabel={rangeLabel}
            ownerLabel={null}
            resetHref={resetLiveHref}
          />
          {kpiGrid}
        </>
      )}

      {totalDossiers === 0 &&
      weekStats.newProspects === 0 &&
      weekStats.firstContacts === 0 &&
      weekStats.relancesJournalisees === 0 &&
      clientsGagnesCount === 0 ? (
        <Surface className="p-8 text-center text-sm text-msk-ink/45">
          Aucune activité pour {scopeLabel.toLowerCase()} sur cette semaine.
          Essayez une autre semaine
          {canGlobal ? " ou un autre collaborateur" : ""}.
        </Surface>
      ) : null}

      <div
        className={
          showStocks
            ? "grid gap-4 lg:grid-cols-2 lg:items-start"
            : "max-w-xl"
        }
      >
        <StageBarChart
          compact
          data={weekBars}
          title="Nouveaux prospects"
          subtitle={
            weekBarsFirst && weekBarsLast
              ? `Tendance ${weekBarsFirst} → ${weekBarsLast} (4 semaines)`
              : "Tendance sur 4 semaines"
          }
          totalLabel={weekBarsTotal}
        />
        {showStocks ? (
          <StageDonutChart
            data={byStage}
            ownerId={focusOwnerId}
            period={period}
            canFilterOwners={canGlobal}
            subtitle="à date — clic = filtre liste"
          />
        ) : null}
      </div>

      {scopeMode === "user" ? (
        <GoalsProgressStrip
          progress={goalProgress}
          title={`Objectifs — ${scopeLabel}`}
          detailHref={objectifsHref}
          detailLabel="Objectifs"
        />
      ) : (
        <Surface className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="text-sm font-semibold text-msk-ink">
              Objectifs de l’équipe
            </p>
            <p className="mt-1 text-xs text-msk-ink/45">
              Vue combinée : choisissez un collaborateur pour voir ses objectifs
              individuels, ou ouvrez l’assignation globale.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionLink
              href={objectifsHref}
              icon={Target}
              variant="secondary"
              size="sm"
            >
              Objectifs
            </ActionLink>
          </div>
        </Surface>
      )}

      <p className="text-xs text-msk-ink/40">
        Semaine ouvrée :{" "}
        {weekStart.toLocaleDateString("fr-FR", { timeZone: "UTC" })} →{" "}
        {weekFri.toLocaleDateString("fr-FR", { timeZone: "UTC" })}
        {" · "}données jusqu’au{" "}
        {weekSun.toLocaleDateString("fr-FR", { timeZone: "UTC" })}
      </p>
    </PageShell>
  );
}
