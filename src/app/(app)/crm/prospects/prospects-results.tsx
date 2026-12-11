import Link from "next/link";
import { redirect } from "next/navigation";
import type { CrmPipelineStage, Prisma } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import { prisma } from "@/lib/prisma";
import {
  canReassignCrmDeal,
  crmProspectListScopeWhere,
} from "@/lib/crm/scope";
import {
  injectOwnerIfMissing,
  listCommercialRoster,
  rosterToOwnerOptions,
} from "@/lib/crm/team";
import { formatContactLabel } from "@/lib/crm/contact-label";
import {
  SOURCE_LABELS,
  STAGE_LABELS,
  STAGE_ORDER,
  stagesForFilter,
} from "@/lib/crm/labels";
import { isTestOrgName } from "@/lib/crm/test-data";
import { startOfLocalDay } from "@/lib/crm/relance-buckets";
import {
  clampPage,
  DEFAULT_PAGE_SIZE,
  pageSkip,
  parsePage,
  totalPages,
} from "@/lib/list/pagination";
import { parseListSort, type SortColumnMap, type SortDir } from "@/lib/list/sort";
import { Badge } from "@/components/ui/badge";
import { ClickableRowLink } from "@/components/ui/clickable-row-link";
import { StopPropagationTd } from "@/components/ui/stop-propagation-td";
import { ListPagination } from "@/components/ui/list-pagination";
import { SortableTh, PlainTh } from "@/components/ui/sortable-th";
import { ScopeFocusBanner } from "@/components/crm/scope-focus-banner";
import { OriginChip } from "@/components/crm/origin-chip";
import { RelanceCountBadge } from "@/components/crm/relance-count-badge";
import { AssignProspectForm } from "@/components/crm/assign-prospect-form";
import { ProspectHardDeleteControl } from "@/components/crm/prospect-hard-delete";
import { ListTableScroll } from "@/components/ui/list-table-scroll";
import {
  OUTREACH_ACTIVITY_TYPES,
  outreachCountByOpportunityIds,
} from "@/lib/crm/follow-up-count";
import { normalizeUiStage } from "@/lib/crm/guide-rules";
import {
  dateRangeFilter,
  hasCrmScopePeriodParams,
  isCrmStockListParams,
  parseCrmPeriod,
  shouldFilterProspectsByCrmPeriod,
} from "@/lib/crm/scope-period";
import {
  parseProspectFilterOwnerIds,
  parseProspectFilterSources,
} from "@/lib/crm/prospect-list-filters";

const PROSPECT_SORT_COLUMNS = {
  org: (dir: SortDir) => ({ organization: { name: dir } }),
  source: (dir: SortDir) => ({ source: dir }),
  stage: (dir: SortDir) => ({ stage: dir }),
  nextAction: (dir: SortDir) => ({ nextAction: dir }),
  followUpAt: (dir: SortDir) => [
    { followUpAt: dir },
    { updatedAt: "desc" as const },
  ],
  owner: (dir: SortDir) => ({ owner: { lastName: dir } }),
  createdBy: (dir: SortDir) => ({ createdBy: { lastName: dir } }),
} satisfies SortColumnMap<
  | "org"
  | "source"
  | "stage"
  | "nextAction"
  | "followUpAt"
  | "owner"
  | "createdBy"
>;

function stageTone(stage: string): "muted" | "success" | "coral" | "blue" | "ink" {
  if (stage === "GAGNE") return "success";
  if (stage === "PERDU") return "coral";
  if (stage === "CLOTURE") return "ink";
  if (stage === "INTERESSE" || stage === "DEVIS_ENVOYE") return "blue";
  return "muted";
}

const PROSPECT_LIST_STAGES = STAGE_ORDER.filter((s) => s !== "GAGNE");

export function buildProspectWhere(
  sp: Record<string, string | undefined>,
  scope: Prisma.CrmOpportunityWhereInput,
  now: Date,
  periodCreatedAt?: { gte: Date; lte: Date } | null,
): Prisma.CrmOpportunityWhereInput {
  const where: Prisma.CrmOpportunityWhereInput = { ...scope };
  const andParts: Prisma.CrmOpportunityWhereInput[] = [
    { comClients: { none: {} } },
  ];

  const stageFilterRaw = (sp.stages
    ? (sp.stages.split(",").filter(Boolean) as CrmPipelineStage[])
    : []
  ).filter((s) => s !== "GAGNE");
  if (stageFilterRaw.length) {
    where.stage = { in: [...new Set(stageFilterRaw.flatMap(stagesForFilter))] };
  } else {
    where.stage = { in: [...PROSPECT_LIST_STAGES, "NEGOCIATION"] };
  }

  const sourceList = parseProspectFilterSources(sp);
  if (sourceList.length === 1) {
    where.source = sourceList[0];
  } else if (sourceList.length > 1) {
    where.source = { in: sourceList };
  }

  const ownerFilterIds = parseProspectFilterOwnerIds(sp);
  if (ownerFilterIds?.length === 1) {
    where.ownerId = ownerFilterIds[0];
  } else if (ownerFilterIds && ownerFilterIds.length > 1) {
    where.ownerId = { in: ownerFilterIds };
  }

  const isStockView = isCrmStockListParams(sp);

  if (!isStockView && periodCreatedAt) {
    where.createdAt = periodCreatedAt;
  } else if (!isStockView && !hasCrmScopePeriodParams(sp) && sp.on) {
    const start = new Date(sp.on);
    start.setHours(0, 0, 0, 0);
    const end = new Date(sp.on);
    end.setHours(23, 59, 59, 999);
    where.createdAt = { gte: start, lte: end };
  } else if (
    !isStockView &&
    !hasCrmScopePeriodParams(sp) &&
    (sp.from || sp.to)
  ) {
    where.createdAt = {};
    if (sp.from) where.createdAt.gte = new Date(sp.from);
    if (sp.to) {
      const t = new Date(sp.to);
      t.setHours(23, 59, 59, 999);
      where.createdAt.lte = t;
    }
  }

  if (sp.late === "1") {
    where.followUpAt = { lt: startOfLocalDay(now) };
    where.stage = {
      in: PROSPECT_LIST_STAGES.filter((s) => s !== "PERDU" && s !== "CLOTURE"),
    };
  }

  if (sp.devisRetard === "1") {
    const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    where.stage = "INTERESSE";
    where.comQuotes = { none: {} };
    andParts.push({
      OR: [
        { interestedAt: { lt: cutoff } },
        { interestedAt: null, updatedAt: { lt: cutoff } },
      ],
    });
  }

  const q = sp.q?.trim();
  if (q) {
    andParts.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { organization: { name: { contains: q, mode: "insensitive" } } },
        {
          organization: {
            contacts: {
              some: {
                OR: [
                  { firstName: { contains: q, mode: "insensitive" } },
                  { lastName: { contains: q, mode: "insensitive" } },
                  { phone: { contains: q, mode: "insensitive" } },
                ],
              },
            },
          },
        },
      ],
    });
  }

  if (andParts.length) {
    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []),
      ...andParts,
    ];
  }

  return where;
}

export async function ProspectsResults({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requireUser();
  if (!hasPermission(user, "crm.access")) redirect("/accueil");

  const sp = await searchParams;
  if (sp.vue === "etapes") {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (v && k !== "vue") p.set(k, v);
    }
    const qs = p.toString();
    redirect(qs ? `/crm/prospects?${qs}` : "/crm/prospects");
  }

  const now = new Date();
  const pageSize = DEFAULT_PAGE_SIZE;
  const requestedPage = parsePage(sp.page);
  const listScope = crmProspectListScopeWhere(user);

  const isStockView = isCrmStockListParams(sp);
  const isNouveauxEvent = sp.event === "nouveaux";
  const applyPeriodFilter = shouldFilterProspectsByCrmPeriod(sp);
  const period =
    applyPeriodFilter || hasCrmScopePeriodParams(sp)
      ? parseCrmPeriod(sp)
      : null;
  const periodCreatedAt =
    applyPeriodFilter && period
      ? dateRangeFilter(period.from, period.to)
      : null;

  let where = buildProspectWhere(sp, listScope, now, periodCreatedAt);

  const relancesMin = Number.parseInt(sp.relancesMin ?? "", 10);
  if (Number.isFinite(relancesMin) && relancesMin > 0) {
    const grouped = await prisma.crmActivity.groupBy({
      by: ["opportunityId"],
      where: {
        type: { in: OUTREACH_ACTIVITY_TYPES },
        opportunityId: { not: null },
        opportunity: where,
      },
      _count: { _all: true },
      // Prisma 6 : having sur le champ groupé (pas `_count._all`).
      having: {
        opportunityId: {
          _count: { gte: relancesMin },
        },
      },
    });
    const matching = grouped
      .map((r) => r.opportunityId)
      .filter((id): id is string => Boolean(id));
    where = {
      ...where,
      id: { in: matching.length > 0 ? matching : ["__none__"] },
    };
  }

  const dealInclude = {
    organization: {
      select: {
        name: true,
        sector: true,
        contacts: { where: { isPrimary: true }, take: 1 },
      },
    },
    owner: { select: { firstName: true, lastName: true } },
    createdBy: { select: { firstName: true, lastName: true } },
  } as const;

  const sort = parseListSort(sp, PROSPECT_SORT_COLUMNS, {
    key: "followUpAt",
    dir: "asc",
  });

  const total = await prisma.crmOpportunity.count({ where });
  const page = clampPage(requestedPage, total, pageSize);
  const deals = await prisma.crmOpportunity.findMany({
    where,
    include: dealInclude,
    orderBy: sort.orderBy as Prisma.CrmOpportunityOrderByWithRelationInput[],
    skip: pageSkip(page, pageSize),
    take: pageSize,
  });

  const outreachMap = await outreachCountByOpportunityIds(
    deals.map((d) => d.id),
  );

  const canReassign = canReassignCrmDeal(user);
  const canDeleteProspect = hasPermission(user, "crm.prospect.delete");
  const showRowActions = canReassign || canDeleteProspect;
  const filterRoster = await listCommercialRoster({
    mode: "filter",
    extraIds: [user.id],
  });
  let owners = rosterToOwnerOptions(filterRoster);
  const ownerIdsForPicker = parseProspectFilterOwnerIds(sp) ?? [];
  const missingOwnerIds = ownerIdsForPicker.filter(
    (id) => !owners.some((o) => o.value === id),
  );
  for (const oid of missingOwnerIds) {
    owners = await injectOwnerIfMissing(owners, oid);
  }
  const commercials = canReassign
    ? (
        await listCommercialRoster({ mode: "assign", extraIds: [user.id] })
      ).map((u) => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
      }))
    : [];
  const stageFilterRaw = sp.stages
    ? (sp.stages.split(",").filter(Boolean) as CrmPipelineStage[])
    : [];
  const qTrim = sp.q?.trim() ?? "";

  const focusOwnerLabel = sp.owner
    ? (owners.find((o) => o.value === sp.owner)?.label ?? "Collaborateur")
    : null;

  const sourceFilterList = parseProspectFilterSources(sp);

  const clearOwnerHref = (() => {
    const p = new URLSearchParams(
      Object.entries(sp).filter(
        (e): e is [string, string] =>
          typeof e[1] === "string" &&
          e[0] !== "owner" &&
          e[0] !== "owners",
      ),
    );
    const s = p.toString();
    return s ? `/crm/prospects?${s}` : "/crm/prospects";
  })();

  /** Effacer chips : garde le focus collaborateur (`owner`) + portefeuille ; retire le reste. */
  const clearFiltersHref = (() => {
    const p = new URLSearchParams();
    if (sp.owner) p.set("owner", sp.owner);
    if (isStockView || sp.view === "stock") p.set("view", "stock");
    const s = p.toString();
    return s ? `/crm/prospects?${s}` : "/crm/prospects";
  })();

  const pages = totalPages(total, pageSize);
  const listParams: Record<string, string | undefined> = { ...sp };
  delete listParams.vue;
  delete listParams.page;
  listParams.sort = sort.key;
  listParams.dir = sort.dir;

  const legacyDateFilter =
    !hasCrmScopePeriodParams(sp) &&
    (Boolean(sp.on) || Boolean(sp.from) || Boolean(sp.to));

  const hasModalOwnerFilter = Boolean(sp.owners?.trim());

  const hasActiveFilters =
    stageFilterRaw.length > 0 ||
    sp.late === "1" ||
    sp.devisRetard === "1" ||
    Boolean(qTrim) ||
    sourceFilterList.length > 0 ||
    hasModalOwnerFilter ||
    applyPeriodFilter ||
    legacyDateFilter ||
    (Number.isFinite(relancesMin) && relancesMin > 0);

  return (
    <>
      {focusOwnerLabel ? (
        <div className="border-b border-msk-ink/6 px-4 py-3">
          <ScopeFocusBanner
            label={focusOwnerLabel}
            periodLabel={applyPeriodFilter ? period?.label : undefined}
            clearHref={clearOwnerHref}
            clearAriaLabel="Voir toute l’équipe"
          />
          {applyPeriodFilter && period ? (
            <p className="mt-2 text-xs text-msk-ink/45">
              {isNouveauxEvent ? "Nouveaux" : "Créés"} · {period.label}
              {isStockView ? " · à date" : ""}
            </p>
          ) : null}
        </div>
      ) : null}

      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-msk-ink/6 px-4 py-2.5">
          {qTrim ? <Badge tone="blue">« {qTrim} »</Badge> : null}
          {[
            ...new Map(
              stageFilterRaw.map((s) => [
                STAGE_LABELS[s] ?? s,
                STAGE_LABELS[s] ?? s,
              ]),
            ).values(),
          ].map((label) => (
            <Badge key={label} tone="blue">
              {label}
            </Badge>
          ))}
          {sourceFilterList.map((src) => (
            <Badge key={src} tone="blue">
              {SOURCE_LABELS[src] ?? src}
            </Badge>
          ))}
          {hasModalOwnerFilter && !sp.owner
            ? sp.owners!
                .split(",")
                .map((o) => o.trim())
                .filter(Boolean)
                .map((id) => {
                  const opt = owners.find((x) => x.value === id);
                  return (
                    <Badge key={`own-${id}`} tone="blue">
                      Suivi · {opt?.label ?? id}
                    </Badge>
                  );
                })
            : null}
          {sp.late === "1" ? (
            <Badge tone="coral">Relances en retard</Badge>
          ) : null}
          {sp.devisRetard === "1" ? (
            <Badge tone="coral">Sans devis depuis 24 h</Badge>
          ) : null}
          {Number.isFinite(relancesMin) && relancesMin > 0 ? (
            <Badge tone="coral">Relancés ≥ {relancesMin}×</Badge>
          ) : null}
          {applyPeriodFilter && period ? (
            <Badge tone="blue">
              {isNouveauxEvent ? "Nouveaux" : "Créés"} · {period.label}
            </Badge>
          ) : null}
          {legacyDateFilter && sp.on ? (
            <Badge tone="blue">Créé le {sp.on}</Badge>
          ) : null}
          {legacyDateFilter && !sp.on && (sp.from || sp.to) ? (
            <Badge tone="blue">
              Créé {sp.from ? `du ${sp.from}` : ""}
              {sp.to ? ` au ${sp.to}` : ""}
            </Badge>
          ) : null}
          <Link
            prefetch={false}
            href={clearFiltersHref}
            className="ml-1 text-xs font-medium text-msk-blue hover:underline"
          >
            Effacer
          </Link>
        </div>
      ) : null}

      <ListTableScroll>
        <table className="w-full min-w-280 text-center text-sm">
          <thead className="border-b border-msk-ink/8 bg-msk-chalk/50 text-[11px] uppercase tracking-wide text-msk-ink/40">
            <tr>
              <SortableTh
                label="Entreprise"
                column="org"
                sort={sort.key}
                dir={sort.dir}
                pathname="/crm/prospects"
                searchParams={listParams}
                align="center"
              />
              <PlainTh align="center">Contact / poste</PlainTh>
              <PlainTh align="center">Téléphone</PlainTh>
              <SortableTh
                label="Origine"
                column="source"
                sort={sort.key}
                dir={sort.dir}
                pathname="/crm/prospects"
                searchParams={listParams}
                align="center"
              />
              <SortableTh
                label="Statut"
                column="stage"
                sort={sort.key}
                dir={sort.dir}
                pathname="/crm/prospects"
                searchParams={listParams}
                align="center"
              />
              <PlainTh align="center">Relances</PlainTh>
              <SortableTh
                label="Prochaine action"
                column="nextAction"
                sort={sort.key}
                dir={sort.dir}
                pathname="/crm/prospects"
                searchParams={listParams}
                align="center"
              />
              <SortableTh
                label="Relance"
                column="followUpAt"
                sort={sort.key}
                dir={sort.dir}
                pathname="/crm/prospects"
                searchParams={listParams}
                defaultDir="asc"
                align="center"
              />
              <SortableTh
                label="Suivi par"
                column="owner"
                sort={sort.key}
                dir={sort.dir}
                pathname="/crm/prospects"
                searchParams={listParams}
                align="center"
              />
              <SortableTh
                label="Créé par"
                column="createdBy"
                sort={sort.key}
                dir={sort.dir}
                pathname="/crm/prospects"
                searchParams={listParams}
                align="center"
              />
              {showRowActions ? (
                <PlainTh align="center">
                  {canDeleteProspect && canReassign
                    ? "Actions"
                    : canDeleteProspect
                      ? "Actions"
                      : "Affecter"}
                </PlainTh>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-msk-ink/6">
            {deals.length === 0 ? (
              <tr>
                <td
                  colSpan={showRowActions ? 11 : 10}
                  className="px-4 py-10 text-center text-msk-ink/40"
                >
                  {qTrim
                    ? "Aucun prospect pour cette recherche."
                    : "Aucun prospect."}
                </td>
              </tr>
            ) : (
              deals.map((d) => {
                const c = d.organization.contacts[0];
                const overdue =
                  d.followUpAt != null &&
                  d.followUpAt < startOfLocalDay(now) &&
                  d.stage !== "GAGNE" &&
                  d.stage !== "PERDU" &&
                  d.stage !== "CLOTURE";
                const uiStage = normalizeUiStage(d.stage);
                return (
                  <ClickableRowLink
                    key={d.id}
                    href={`/crm/prospects/${d.id}`}
                  >
                    <td className="px-4 py-3">
                      <span className="inline-flex flex-wrap items-center justify-center gap-1.5 font-medium text-msk-ink">
                        {d.organization.name}
                        {isTestOrgName(d.organization.name) ? (
                          <Badge tone="coral">TEST</Badge>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-msk-ink/75">
                      {(() => {
                        const label = c
                          ? formatContactLabel(c.firstName, c.lastName)
                          : null;
                        const jobOk = formatContactLabel(
                          c?.jobTitle ?? null,
                          null,
                        );
                        if (!label && !jobOk) return "—";
                        return (
                          <span className="inline-flex flex-col items-center">
                            {label ? (
                              <span className="font-medium text-msk-ink">
                                {label}
                              </span>
                            ) : null}
                            {jobOk ? (
                              <span className="text-xs font-medium text-msk-ink/55">
                                {jobOk}
                              </span>
                            ) : null}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-msk-ink/75">
                      {c?.phone?.trim() ? c.phone : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex justify-center">
                        <OriginChip source={d.source} size="compact" />
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex justify-center">
                        <Badge tone={stageTone(uiStage)}>
                          {STAGE_LABELS[uiStage]}
                        </Badge>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex justify-center">
                        <RelanceCountBadge
                          count={outreachMap.get(d.id) ?? 0}
                          compact
                        />
                      </span>
                    </td>
                    <td className="max-w-45 truncate px-4 py-3 text-msk-ink/70">
                      {d.nextAction || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
                        <span>
                          {d.followUpAt
                            ? d.followUpAt.toLocaleDateString("fr-FR")
                            : "—"}
                        </span>
                        {overdue ? <Badge tone="coral">Retard</Badge> : null}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-msk-ink/70">
                      {d.owner.firstName} {d.owner.lastName}
                    </td>
                    <td className="px-4 py-3 text-xs text-msk-ink/60">
                      <span className="inline-flex flex-col items-center gap-0.5">
                        <span className="font-medium text-msk-ink/80">
                          {d.createdBy.firstName} {d.createdBy.lastName}
                        </span>
                        <span className="text-[11px] font-normal tabular-nums text-msk-ink/40">
                          {d.createdAt.toLocaleDateString("fr-FR")}
                        </span>
                      </span>
                    </td>
                    {showRowActions ? (
                      <StopPropagationTd className="px-4 py-3">
                        <span className="inline-flex items-center justify-center gap-1">
                          {canReassign ? (
                            <AssignProspectForm
                              commercials={commercials}
                              opportunityId={d.id}
                              currentOwnerId={d.ownerId}
                              prospects={[
                                {
                                  id: d.id,
                                  label: d.organization.name,
                                  ownerId: d.ownerId,
                                  ownerLabel: `${d.owner.firstName} ${d.owner.lastName}`,
                                },
                              ]}
                              triggerLabel="Affecter"
                              iconOnly
                            />
                          ) : null}
                          {canDeleteProspect ? (
                            <ProspectHardDeleteControl
                              opportunityId={d.id}
                              entityLabel={d.organization.name}
                              compact
                            />
                          ) : null}
                        </span>
                      </StopPropagationTd>
                    ) : null}
                  </ClickableRowLink>
                );
              })
            )}
          </tbody>
        </table>
      </ListTableScroll>
      <ListPagination
        pathname="/crm/prospects"
        searchParams={listParams}
        page={page}
        totalPages={pages}
        total={total}
        pageSize={pageSize}
      />
    </>
  );
}
