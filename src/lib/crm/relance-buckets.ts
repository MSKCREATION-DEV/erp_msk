/**
 * Classification des relances ouvertes (file `/crm/relances`).
 *
 * Les quatre buckets sont **exclusifs** et partitionnent la file ouverte :
 * overdue ∪ today ∪ week ∪ later = toutes les tâches OPEN.
 *
 * « week » = échéance après aujourd’hui et ≤ maintenant+7j (pas la semaine CRM UTC).
 * « Relances faites » (activités journalisées) est un indicateur de **flux**
 * séparé — ne fait pas partie de cette partition.
 */

export type RelanceDueBucket = "overdue" | "today" | "week" | "later";

export type RelanceDueBuckets<T> = {
  overdue: T[];
  today: T[];
  week: T[];
  later: T[];
};

export function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Parse une date de relance (`YYYY-MM-DD` depuis `<input type="date">` ou ISO)
 * en midi UTC (`YYYY-MM-DDT12:00:00.000Z`) pour éviter tout décalage de fuseau
 * horaire (minuit UTC) et toute comparaison erronée avec `startOfLocalDay(now)`.
 */
export function parseFollowUpDate(raw: string | null | undefined): Date | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0));
    if (
      Number.isNaN(d.getTime()) ||
      d.getUTCFullYear() !== year ||
      d.getUTCMonth() !== month - 1 ||
      d.getUTCDate() !== day
    ) {
      return null;
    }
    return d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function endOfLocalDay(d: Date): Date {
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    23,
    59,
    59,
    999,
  );
}

/** Fin de la fenêtre « sous 7 jours » (jour J+7 inclus, hors aujourd’hui). */
export function endOfLocalWeekAhead(now: Date, days = 7): Date {
  const sod = startOfLocalDay(now);
  return endOfLocalDay(
    new Date(sod.getFullYear(), sod.getMonth(), sod.getDate() + days),
  );
}

export function classifyRelanceDue(
  dueAt: Date,
  now: Date = new Date(),
): RelanceDueBucket {
  const sod = startOfLocalDay(now);
  const eod = endOfLocalDay(now);
  const weekEnd = endOfLocalWeekAhead(now);
  if (dueAt < sod) return "overdue";
  if (dueAt <= eod) return "today";
  if (dueAt <= weekEnd) return "week";
  return "later";
}

/**
 * Filtre Prisma `dueAt` pour une vue Relances (hors « tous »).
 * Permet de ne pas charger toute la file quand un chip est actif.
 */
export function dueAtWhereForBucket(
  bucket: RelanceDueBucket | "tous",
  now: Date = new Date(),
): { lt: Date } | { gte: Date; lte: Date } | { gt: Date; lte: Date } | { gt: Date } | undefined {
  if (bucket === "tous") return undefined;
  const sod = startOfLocalDay(now);
  const eod = endOfLocalDay(now);
  const weekEnd = endOfLocalWeekAhead(now);
  switch (bucket) {
    case "overdue":
      return { lt: sod };
    case "today":
      return { gte: sod, lte: eod };
    case "week":
      return { gt: eod, lte: weekEnd };
    case "later":
      return { gt: weekEnd };
  }
}

export function partitionRelanceDue<T extends { dueAt: Date }>(
  tasks: T[],
  now: Date = new Date(),
): RelanceDueBuckets<T> {
  const out: RelanceDueBuckets<T> = {
    overdue: [],
    today: [],
    week: [],
    later: [],
  };
  for (const t of tasks) {
    out[classifyRelanceDue(t.dueAt, now)].push(t);
  }
  return out;
}

/** Totaux pour KPI — `open` = file complète (retard inclus). */
export function summarizeRelanceDueBuckets(
  buckets: RelanceDueBuckets<unknown>,
): {
  overdue: number;
  today: number;
  week: number;
  later: number;
  open: number;
} {
  const overdue = buckets.overdue.length;
  const today = buckets.today.length;
  const week = buckets.week.length;
  const later = buckets.later.length;
  return {
    overdue,
    today,
    week,
    later,
    open: overdue + today + week + later,
  };
}
