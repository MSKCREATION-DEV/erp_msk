/**
 * Résolution pure des cibles objectifs CRM — safe hors server-only / sans Prisma.
 */
import {
  type GoalPeriodGrain,
  scaleGoalTarget,
} from "@/lib/crm/goal-scale";
import {
  DEFAULT_GOALS,
  GOAL_METRICS,
  type GoalMetric,
} from "@/lib/crm/goals-meta";

export type GoalRow = {
  scope: string;
  userId: string | null;
  metric: string;
  periodType: string;
  periodStart: Date;
  target: number;
};

export type GoalTargetSource =
  | "exact"
  | "inherited"
  | "parent"
  | "team_exact"
  | "team_inherited"
  | "team_parent"
  | "default";

export type GoalTargetDetail = {
  target: number;
  source: GoalTargetSource;
  fromPeriodStart?: Date;
};

function isGrain(v: string): v is GoalPeriodGrain {
  return v === "DAY" || v === "WEEK" || v === "MONTH";
}

export function defaultsForGrain(
  grain: GoalPeriodGrain,
): Record<GoalMetric, number> {
  const out = {} as Record<GoalMetric, number>;
  for (const m of GOAL_METRICS) {
    out[m] = scaleGoalTarget(DEFAULT_GOALS[m], "WEEK", grain);
  }
  return out;
}

function containingWeekStart(day: Date): Date {
  const d = new Date(
    Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()),
  );
  const dow = d.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

function containingMonthStart(day: Date): Date {
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));
}

function utcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function sameUtcDate(a: Date, b: Date): boolean {
  return utcDateKey(a) === utcDateKey(b);
}

const GRAIN_TIE_ORDER: Record<GoalPeriodGrain, number> = {
  MONTH: 3,
  WEEK: 2,
  DAY: 1,
};

function pickMostRecentPrior(
  rows: (GoalRow & { periodType: GoalPeriodGrain })[],
  grain: GoalPeriodGrain,
  targetKey: string,
): (GoalRow & { periodType: GoalPeriodGrain }) | null {
  const prior = rows.filter((r) => utcDateKey(r.periodStart) < targetKey);
  if (prior.length === 0) return null;

  const sameGrain = prior.filter((r) => r.periodType === grain);
  const pool = sameGrain.length > 0 ? sameGrain : prior;

  return pool.reduce((best, cur) => {
    const bestKey = utcDateKey(best.periodStart);
    const curKey = utcDateKey(cur.periodStart);
    if (curKey > bestKey) return cur;
    if (curKey < bestKey) return best;
    return GRAIN_TIE_ORDER[cur.periodType] > GRAIN_TIE_ORDER[best.periodType]
      ? cur
      : best;
  });
}

/**
 * Résout une cible + sa source (effective-dated avec reconduction automatique) :
 * - Aucune ligne avec `periodStart > P` n'est jamais prise en compte.
 * - Pour un `userId` donné :
 *   1. USER exact (G, P)
 *   2. USER parent exact contenant P
 *   3. USER carry-over (periodStart < P, même grain G d'abord, sinon converti)
 *   4. TEAM exact (G, P) → TEAM parent exact → TEAM carry-over (periodStart < P)
 *   5. Défaut du grain G
 * - Sans `userId` (scope TEAM) : étapes 4 → 5.
 */
export function resolveMetricTargetDetailFromRows(
  rows: GoalRow[],
  metric: GoalMetric,
  grain: GoalPeriodGrain,
  periodStart: Date,
  userId?: string,
): GoalTargetDetail {
  const targetKey = utcDateKey(periodStart);
  const candidates = rows.filter(
    (r): r is GoalRow & { periodType: GoalPeriodGrain } =>
      r.metric === metric &&
      isGrain(r.periodType) &&
      utcDateKey(r.periodStart) <= targetKey,
  );

  const weekStart = containingWeekStart(periodStart);
  const monthStart = containingMonthStart(periodStart);

  const parentChain: { type: GoalPeriodGrain; start: Date }[] =
    grain === "DAY"
      ? [
          { type: "WEEK", start: weekStart },
          { type: "MONTH", start: monthStart },
        ]
      : grain === "WEEK"
        ? [
            { type: "MONTH", start: monthStart },
            { type: "DAY", start: periodStart },
          ]
        : [
            { type: "WEEK", start: weekStart },
            { type: "DAY", start: periodStart },
          ];

  const resolveForScope = (
    scope: "USER" | "TEAM",
  ): GoalTargetDetail | null => {
    const scoped = candidates.filter((r) => {
      if (r.scope !== scope) return false;
      if (scope === "USER") return userId != null && r.userId === userId;
      return r.userId == null;
    });
    if (scoped.length === 0) return null;

    // 1. Exact (G, P)
    const exact = scoped.find(
      (r) => r.periodType === grain && sameUtcDate(r.periodStart, periodStart),
    );
    if (exact) {
      return {
        target: exact.target,
        source: scope === "USER" ? "exact" : "team_exact",
        fromPeriodStart: exact.periodStart,
      };
    }

    // 2. Parent exact contenant P
    for (const parent of parentChain) {
      const hit = scoped.find(
        (r) =>
          r.periodType === parent.type &&
          sameUtcDate(r.periodStart, parent.start),
      );
      if (hit) {
        return {
          target: scaleGoalTarget(hit.target, parent.type, grain),
          source: scope === "USER" ? "parent" : "team_parent",
          fromPeriodStart: hit.periodStart,
        };
      }
    }

    // 3. Carry-over (periodStart < P) : même grain G d'abord, sinon converti
    const prior = pickMostRecentPrior(scoped, grain, targetKey);
    if (prior) {
      return {
        target:
          prior.periodType === grain
            ? prior.target
            : scaleGoalTarget(prior.target, prior.periodType, grain),
        source: scope === "USER" ? "inherited" : "team_inherited",
        fromPeriodStart: prior.periodStart,
      };
    }

    return null;
  };

  if (userId) {
    const fromUser = resolveForScope("USER");
    if (fromUser) return fromUser;
  }

  const fromTeam = resolveForScope("TEAM");
  if (fromTeam) return fromTeam;

  return {
    target: defaultsForGrain(grain)[metric],
    source: "default",
  };
}

/**
 * Résout une cible pour un grain affiché (rétrocompatible).
 */
export function resolveMetricTargetFromRows(
  rows: GoalRow[],
  metric: GoalMetric,
  grain: GoalPeriodGrain,
  periodStart: Date,
  userId?: string,
): number {
  return resolveMetricTargetDetailFromRows(
    rows,
    metric,
    grain,
    periodStart,
    userId,
  ).target;
}

export function applyRowsDetailForPeriod(
  rows: GoalRow[],
  grain: GoalPeriodGrain,
  periodStart: Date,
  userId?: string,
): Record<GoalMetric, GoalTargetDetail> {
  const out = {} as Record<GoalMetric, GoalTargetDetail>;
  for (const m of GOAL_METRICS) {
    out[m] = resolveMetricTargetDetailFromRows(
      rows,
      m,
      grain,
      periodStart,
      userId,
    );
  }
  return out;
}

export function applyRowsForPeriod(
  rows: GoalRow[],
  grain: GoalPeriodGrain,
  periodStart: Date,
  userId?: string,
): Record<GoalMetric, number> {
  const out = {} as Record<GoalMetric, number>;
  for (const m of GOAL_METRICS) {
    out[m] = resolveMetricTargetFromRows(rows, m, grain, periodStart, userId);
  }
  return out;
}

/**
 * Synthèse équipe TB : somme des cibles effectives (USER > TEAM > défaut)
 * des collaborateurs opérationnels fournis.
 */
export function sumEffectiveGoalTargets(
  perUserGoals: Record<GoalMetric, number>[],
): Record<GoalMetric, number> {
  const out = {} as Record<GoalMetric, number>;
  for (const m of GOAL_METRICS) {
    out[m] = 0;
  }
  for (const g of perUserGoals) {
    for (const m of GOAL_METRICS) {
      out[m] += g[m] ?? 0;
    }
  }
  return out;
}
