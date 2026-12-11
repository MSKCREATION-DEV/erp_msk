import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import { listCommercialRoster } from "@/lib/crm/team";
import {
  GOAL_METRICS,
  resolveGoalsDetailForPeriod,
  type GoalMetric,
} from "@/lib/crm/goals";
import {
  assignFormDefaults,
  defaultAssignPeriod,
} from "@/lib/crm/goals-assign";
import { normalizeSearchParams } from "@/lib/crm/scope-period";
import { PageHeader } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";
import { Surface } from "@/components/ui/surface";
import { GoalsForm } from "@/components/crm/goals-form";
import { GoalsAssignTabs } from "@/components/crm/goals-assign-tabs";
import { GoalsCollabNav } from "@/components/crm/goals-collab-assign";

export const metadata: Metadata = {
  title: "Assignation collaborateur · Objectifs",
};

export default async function ObjectifsAssignerCollabPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const user = await requireUser();
  if (!hasPermission(user, "crm.access")) redirect("/accueil");

  const canManage =
    user.isSuperAdmin || hasPermission(user, "crm.reports.global");
  if (!canManage) redirect("/crm/objectifs");

  const { userId } = await params;
  const sp = normalizeSearchParams(await searchParams);
  const period = defaultAssignPeriod(sp);
  const { grain, periodStartIso, weeks } = assignFormDefaults(period);

  const members = (
    await listCommercialRoster({ mode: "assign", extraIds: [user.id] })
  ).map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
  }));

  const focus = members.find((m) => m.id === userId);
  if (!focus) notFound();

  const collabDetails = await resolveGoalsDetailForPeriod(focus.id, period);
  const collabGoals = {} as Record<GoalMetric, number>;
  let latestInherited: Date | null = null;
  for (const m of GOAL_METRICS) {
    collabGoals[m] = collabDetails[m].target;
    const src = collabDetails[m].source;
    if (
      (src === "inherited" || src === "team_inherited") &&
      collabDetails[m].fromPeriodStart &&
      (!latestInherited || collabDetails[m].fromPeriodStart > latestInherited)
    ) {
      latestInherited = collabDetails[m].fromPeriodStart;
    }
  }
  const inheritedFromLabel = latestInherited
    ? latestInherited.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : null;

  return (
    <PageShell>
      <PageHeader
        title={`Objectifs · ${focus.firstName} ${focus.lastName}`}
        description="Ces cibles remplacent l’assignation globale pour cette personne."
        backHref="/crm/objectifs"
        backLabel="Retour à la vue d’ensemble"
        breadcrumbs={[
          { label: "Commercial", href: "/commercial" },
          { label: "Objectifs", href: "/crm/objectifs" },
          { label: focus.firstName },
        ]}
      />

      <Surface className="space-y-6 p-5 sm:p-6">
        <div className="border-b border-msk-ink/8 pb-4">
          <GoalsAssignTabs
            mode="collab"
            firstCollabId={members[0]?.id ?? null}
            currentUserId={focus.id}
          />
        </div>

        <div>
          <h2 className="text-sm font-semibold text-msk-ink">Collaborateur</h2>
          <p className="mt-1 mb-3 text-xs text-msk-ink/45">
            Sélectionnez la personne à qui assigner des objectifs.
          </p>
          <GoalsCollabNav members={members} selectedId={focus.id} />
        </div>

        <div className="border-t border-msk-ink/6 pt-6">
          <GoalsForm
            key={focus.id}
            scope="USER"
            targetUserId={focus.id}
            initial={collabGoals}
            periodType={grain}
            periodStart={periodStartIso}
            weeks={weeks}
            cancelHref={`/crm/objectifs/${focus.id}`}
            submitLabel={`Enregistrer pour ${focus.firstName}`}
            inheritedFromLabel={inheritedFromLabel}
          />
        </div>
      </Surface>
    </PageShell>
  );
}
