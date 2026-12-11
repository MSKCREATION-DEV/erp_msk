import assert from "node:assert/strict";
import {
  resolveMetricTargetDetailFromRows,
  resolveMetricTargetFromRows,
  sumEffectiveGoalTargets,
} from "./goals-resolve";
import type { GoalMetric } from "./goals-meta";
import { buildCrmScopeHref, parseCrmPeriod } from "./scope-period";

type Row = {
  scope: string;
  userId: string | null;
  metric: string;
  periodType: string;
  periodStart: Date;
  target: number;
};

const metric: GoalMetric = "NEW_PROSPECTS";
const userId = "11111111-1111-4111-8111-111111111111";
const week = new Date(Date.UTC(2026, 9, 12)); // lundi 12 oct 2026
const month = new Date(Date.UTC(2026, 9, 1));

{
  // Exact USER
  const rows: Row[] = [
    {
      scope: "USER",
      userId,
      metric,
      periodType: "WEEK",
      periodStart: week,
      target: 20,
    },
    {
      scope: "TEAM",
      userId: null,
      metric,
      periodType: "WEEK",
      periodStart: week,
      target: 15,
    },
  ];
  assert.equal(
    resolveMetricTargetFromRows(rows, metric, "WEEK", week, userId),
    20,
  );
}

{
  // TEAM si pas de USER
  const rows: Row[] = [
    {
      scope: "TEAM",
      userId: null,
      metric,
      periodType: "WEEK",
      periodStart: week,
      target: 12,
    },
  ];
  assert.equal(
    resolveMetricTargetFromRows(rows, metric, "WEEK", week, userId),
    12,
  );
}

{
  // Parent MONTH → WEEK (22 → 5)
  const rows: Row[] = [
    {
      scope: "TEAM",
      userId: null,
      metric,
      periodType: "MONTH",
      periodStart: month,
      target: 22,
    },
  ];
  assert.equal(
    resolveMetricTargetFromRows(rows, metric, "WEEK", week, userId),
    5,
  );
}

{
  // Défaut WEEK = 15
  assert.equal(
    resolveMetricTargetFromRows([], metric, "WEEK", week, userId),
    15,
  );
}

/** Vue d’ensemble : conserve période mois (sans collab — lecture). */
{
  const period = parseCrmPeriod({ periode: "mois", mois: "2026-10" });
  const href = buildCrmScopeHref("/crm/objectifs", {
    period,
    ownerId: null,
    canFilterOwners: false,
    forcePeriod: true,
  });
  assert.match(href, /\/crm\/objectifs/);
  assert.match(href, /periode=mois/);
  assert.match(href, /mois=2026-10/);
  assert.equal(href.includes("collab="), false);
}

{
  const summed = sumEffectiveGoalTargets([
    {
      NEW_PROSPECTS: 10,
      FIRST_CONTACTS: 5,
      MEETINGS: 1,
      FOLLOW_UPS: 8,
    },
    {
      NEW_PROSPECTS: 15,
      FIRST_CONTACTS: 10,
      MEETINGS: 2,
      FOLLOW_UPS: 12,
    },
  ]);
  assert.equal(summed.NEW_PROSPECTS, 25);
  assert.equal(summed.FIRST_CONTACTS, 15);
  assert.equal(summed.MEETINGS, 3);
  assert.equal(summed.FOLLOW_UPS, 20);
}

// --- Carry-over (reconduction automatique effective-dated) ---

const weekS = new Date(Date.UTC(2026, 9, 5)); // lundi 5 oct 2026
const weekS1 = new Date(Date.UTC(2026, 9, 12)); // lundi 12 oct 2026
const weekS2 = new Date(Date.UTC(2026, 9, 19)); // lundi 19 oct 2026
const weekS5 = new Date(Date.UTC(2026, 10, 9)); // lundi 9 nov 2026
const monthM = new Date(Date.UTC(2026, 9, 1)); // 1 oct 2026
const monthM1 = new Date(Date.UTC(2026, 10, 1)); // 1 nov 2026
const monthM2 = new Date(Date.UTC(2026, 11, 1)); // 1 déc 2026

{
  // Carry-over USER semaine S → S+1, S+2, S+5
  const rows: Row[] = [
    {
      scope: "USER",
      userId,
      metric,
      periodType: "WEEK",
      periodStart: weekS,
      target: 25,
    },
  ];
  const d0 = resolveMetricTargetDetailFromRows(rows, metric, "WEEK", weekS, userId);
  assert.equal(d0.target, 25);
  assert.equal(d0.source, "exact");

  const d1 = resolveMetricTargetDetailFromRows(rows, metric, "WEEK", weekS1, userId);
  assert.equal(d1.target, 25);
  assert.equal(d1.source, "inherited");
  assert.equal(d1.fromPeriodStart?.toISOString().slice(0, 10), "2026-10-05");

  assert.equal(resolveMetricTargetFromRows(rows, metric, "WEEK", weekS2, userId), 25);
  assert.equal(resolveMetricTargetFromRows(rows, metric, "WEEK", weekS5, userId), 25);
}

{
  // Carry-over USER mois M → M+1, M+2
  const rows: Row[] = [
    {
      scope: "USER",
      userId,
      metric,
      periodType: "MONTH",
      periodStart: monthM,
      target: 88,
    },
  ];
  const d1 = resolveMetricTargetDetailFromRows(rows, metric, "MONTH", monthM1, userId);
  assert.equal(d1.target, 88);
  assert.equal(d1.source, "inherited");
  assert.equal(d1.fromPeriodStart?.toISOString().slice(0, 10), "2026-10-01");

  assert.equal(resolveMetricTargetFromRows(rows, metric, "MONTH", monthM2, userId), 88);
}

{
  // Carry-over TEAM quand pas de USER
  const rows: Row[] = [
    {
      scope: "TEAM",
      userId: null,
      metric,
      periodType: "WEEK",
      periodStart: weekS,
      target: 18,
    },
  ];
  const dUser = resolveMetricTargetDetailFromRows(rows, metric, "WEEK", weekS2, userId);
  assert.equal(dUser.target, 18);
  assert.equal(dUser.source, "team_inherited");
  assert.equal(dUser.fromPeriodStart?.toISOString().slice(0, 10), "2026-10-05");

  // Scope TEAM seul (userId = undefined)
  const dTeam = resolveMetricTargetDetailFromRows(rows, metric, "WEEK", weekS2);
  assert.equal(dTeam.target, 18);
  assert.equal(dTeam.source, "team_inherited");
}

{
  // Modification en S+2 ne modifie PAS l'historique de S ni S+1
  const rows: Row[] = [
    {
      scope: "USER",
      userId,
      metric,
      periodType: "WEEK",
      periodStart: weekS,
      target: 20,
    },
    {
      scope: "USER",
      userId,
      metric,
      periodType: "WEEK",
      periodStart: weekS2,
      target: 35,
    },
  ];
  assert.equal(resolveMetricTargetFromRows(rows, metric, "WEEK", weekS, userId), 20);
  assert.equal(resolveMetricTargetFromRows(rows, metric, "WEEK", weekS1, userId), 20);
  assert.equal(resolveMetricTargetFromRows(rows, metric, "WEEK", weekS2, userId), 35);
  assert.equal(resolveMetricTargetFromRows(rows, metric, "WEEK", weekS5, userId), 35);
}

{
  // Surcharge USER en S reste prioritaire sur un TEAM en S+1
  const rows: Row[] = [
    {
      scope: "USER",
      userId,
      metric,
      periodType: "WEEK",
      periodStart: weekS,
      target: 24,
    },
    {
      scope: "TEAM",
      userId: null,
      metric,
      periodType: "WEEK",
      periodStart: weekS1,
      target: 12,
    },
  ];
  const d = resolveMetricTargetDetailFromRows(rows, metric, "WEEK", weekS1, userId);
  assert.equal(d.target, 24);
  assert.equal(d.source, "inherited");
}

{
  // Fallback DEFAULT_GOALS quand aucune ligne <= P (même si ligne future > P existe)
  const rows: Row[] = [
    {
      scope: "USER",
      userId,
      metric,
      periodType: "WEEK",
      periodStart: weekS2,
      target: 40,
    },
    {
      scope: "TEAM",
      userId: null,
      metric,
      periodType: "WEEK",
      periodStart: weekS1,
      target: 30,
    },
  ];
  const d = resolveMetricTargetDetailFromRows(rows, metric, "WEEK", weekS, userId);
  assert.equal(d.target, 15);
  assert.equal(d.source, "default");
  assert.equal(d.fromPeriodStart, undefined);
}

{
  // Carry-over cross-grain : USER défini en MONTH M (44) → WEEK en M+1 converti (44 * 5/22 = 10)
  const rows: Row[] = [
    {
      scope: "USER",
      userId,
      metric,
      periodType: "MONTH",
      periodStart: monthM,
      target: 44,
    },
  ];
  const d = resolveMetricTargetDetailFromRows(rows, metric, "WEEK", weekS5, userId);
  assert.equal(d.target, 10);
  assert.equal(d.source, "inherited");
  assert.equal(d.fromPeriodStart?.toISOString().slice(0, 10), "2026-10-01");
}

console.log("goals-resolve.test.ts OK");
