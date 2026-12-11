import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import { prisma } from "@/lib/prisma";
import { runSeries } from "@/lib/db/serial";
import {
  comClientListScopeWhere,
  comInvoiceScopeWhere,
  comQuoteScopeWhere,
} from "@/lib/commercial/scope";
import { crmVisibility, openProspectTaskWhere } from "@/lib/crm/scope";
import { startOfLocalDay } from "@/lib/crm/relance-buckets";
import { commercialTeamUserIds } from "@/lib/crm/team";
import { COMMERCIAL_MODULES } from "@/lib/commercial/modules";
import { canSeeCrmTeamView } from "@/lib/commercial/nav";
import { COM_DOCS_GATED } from "@/lib/commercial/gates";
import { CommercialHubGrid } from "@/components/commercial/commercial-hub-cards";
import { METRIC_NAV_TONE_CHART } from "@/components/ui/metric-nav-card";
import { PageHeader } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";

export const metadata: Metadata = { title: "Commercial" };

const linkBtn =
  "inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-medium transition";
const linkPrimary = `${linkBtn} bg-msk-blue text-white hover:bg-msk-blue/90`;
const linkSecondary = `${linkBtn} border border-msk-ink/15 bg-white text-msk-ink hover:bg-msk-chalk`;

export default async function CommercialHubPage() {
  const user = await requireUser();
  if (
    !hasPermission(user, "com.access") &&
    !hasPermission(user, "crm.access")
  ) {
    redirect("/accueil");
  }

  const teamIds = await commercialTeamUserIds();
  const memberIds = Array.from(new Set([user.id, ...teamIds]));
  const clientWhere = comClientListScopeWhere(user, memberIds);
  const quoteWhere = comQuoteScopeWhere(user, memberIds);
  const invoiceWhere = comInvoiceScopeWhere(user, memberIds);
  const vis = crmVisibility(user);

  const canCrm = hasPermission(user, "crm.access");
  const canCom = hasPermission(user, "com.access");
  const canCreateProspect = hasPermission(user, "crm.prospect.create");
  const canCreateQuote = hasPermission(user, "com.devis.create");

  const taskAssigneeWhere =
    hasPermission(user, "crm.reports.global") || user.isSuperAdmin
      ? {}
      : hasPermission(user, "crm.view_team")
        ? { assigneeId: { in: [user.id, ...teamIds] } }
        : { assigneeId: user.id };

  const sod = startOfLocalDay(new Date());
  const [prospectsSuivis, prospectsTotal, overdue, openRelances, scripts, clients, openQuotes, unpaid] =
    await runSeries([
      /** Toujours « suivis par moi » (pas le périmètre team/global). */
      () =>
        canCrm
          ? prisma.crmOpportunity.count({
              where: {
                ownerId: user.id,
                stage: { notIn: ["GAGNE", "PERDU", "CLOTURE"] },
              },
            })
          : Promise.resolve(0),
      /** Total liste partagée (anti-doublon). */
      () =>
        canCrm
          ? prisma.crmOpportunity.count({
              where: { stage: { notIn: ["GAGNE", "PERDU", "CLOTURE"] } },
            })
          : Promise.resolve(0),
      () =>
        canCrm
          ? prisma.crmTask.count({
              where: {
                status: "OPEN",
                dueAt: { lt: sod },
                ...openProspectTaskWhere(),
                ...taskAssigneeWhere,
              },
            })
          : Promise.resolve(0),
      () =>
        canCrm
          ? prisma.crmTask.count({
              where: {
                status: "OPEN",
                ...openProspectTaskWhere(),
                ...taskAssigneeWhere,
              },
            })
          : Promise.resolve(0),
      () =>
        hasPermission(user, "crm.scripts.view")
          ? prisma.crmScript.count({ where: { active: true } })
          : Promise.resolve(0),
      () =>
        canCom
          ? prisma.comClient.count({ where: clientWhere })
          : Promise.resolve(0),
      () =>
        canCom
          ? prisma.comQuote.count({
              where: {
                ...quoteWhere,
                status: { in: ["BROUILLON", "ENVOYE"] },
              },
            })
          : Promise.resolve(0),
      () =>
        canCom
          ? prisma.comInvoice.count({
              where: {
                ...invoiceWhere,
                status: { in: ["EMISE", "PARTIELLEMENT_PAYEE"] },
              },
            })
          : Promise.resolve(0),
    ]);

  /**
   * Menu → liste Prospects propre (`/crm/prospects`).
   * Les liens filtrés (portefeuille / focus) restent sur TB, Équipe, KPI.
   */
  const modules = COMMERCIAL_MODULES.filter((m) => {
    if (m.id === "equipe" && !canSeeCrmTeamView(user)) return false;
    if (!m.permission) return true;
    return hasPermission(user, m.permission);
  }).map((m) => {
    if (m.id === "relances") {
      return {
        ...m,
        description:
          vis === "own"
            ? "Mes relances ouvertes — en retard, aujourd’hui, sous 7 jours."
            : "Relances ouvertes du périmètre — en retard et à venir.",
      };
    }
    return m;
  });

  const counts: Partial<
    Record<
      string,
      | number
      | { value: number; hint: string }
      | {
          dual: [
            { value: number; caption: string; color?: string },
            { value: number; caption: string; color?: string },
          ];
        }
    >
  > = {
    prospects: {
      dual: [
        {
          value: prospectsTotal,
          caption: "total",
          color: METRIC_NAV_TONE_CHART.blue,
        },
        {
          value: prospectsSuivis,
          caption: "suivis par moi",
          color: METRIC_NAV_TONE_CHART.coral,
        },
      ],
    },
    relances: {
      value: overdue,
      hint:
        overdue > 0
          ? `en retard · ${openRelances} ouvertes`
          : openRelances > 0
            ? `${openRelances} ouvertes · 0 retard`
            : "aucune ouverte",
    },
    scripts,
    clients: {
      value: clients,
      hint:
        vis === "own" || !canCom
          ? clients === 1
            ? "mon client"
            : "mes clients"
          : clients === 1
            ? "client"
            : "clients",
    },
    devis: openQuotes,
    factures: unpaid,
  };

  return (
    <PageShell>
      <PageHeader
        title="Commercial"
        description="Prospection, vente et pilotage."
        breadcrumbs={[{ label: "Accueil", href: "/accueil" }]}
        actions={
          <div className="flex flex-wrap gap-2">
            {canCreateProspect ? (
              <Link
                prefetch={false}
                href="/crm/prospects/nouveau"
                className={linkPrimary}
              >
                + Nouveau prospect
              </Link>
            ) : null}
            {canCreateQuote && !COM_DOCS_GATED ? (
              <Link
                prefetch={false}
                href="/commercial/devis/nouveau"
                className={linkSecondary}
              >
                + Nouveau devis
              </Link>
            ) : null}
          </div>
        }
      />

      <CommercialHubGrid modules={modules} counts={counts} />
    </PageShell>
  );
}
