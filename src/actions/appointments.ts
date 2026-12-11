"use server";

import { revalidatePath } from "next/cache";
import { redirectWithFlash } from "@/lib/toast/flash";
import { z } from "zod";
import {
  CrmActivityType,
  CrmAppointmentStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { canMutateCrmDeal } from "@/lib/crm/scope";
import { MEETING_TYPE_VALUES, parseMeetingType } from "@/lib/crm/appointment-meta";
import type { ActionResult } from "@/actions/auth";

const createSchema = z.object({
  opportunityId: z.string().trim().optional().default(""),
  clientId: z.string().trim().optional().default(""),
  title: z.string().trim().min(2).max(200),
  meetingType: z
    .enum(MEETING_TYPE_VALUES)
    .optional()
    .or(z.literal("")),
  startsAt: z.string().min(1),
  endsAt: z.string().optional().default(""),
  location: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});

const updateSchema = z.object({
  appointmentId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(200),
  meetingType: z
    .enum(MEETING_TYPE_VALUES)
    .optional()
    .or(z.literal("")),
  startsAt: z.string().min(1),
  endsAt: z.string().optional().default(""),
  location: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});

function parseDateTime(raw: string): Date | null {
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function revalidateAppointmentPaths(
  id: string,
  opportunityId?: string | null,
  clientId?: string | null,
) {
  revalidatePath("/crm/rdv");
  revalidatePath(`/crm/rdv/${id}`);
  revalidatePath("/crm");
  if (opportunityId) revalidatePath(`/crm/prospects/${opportunityId}`);
  if (clientId) revalidatePath(`/commercial/clients/${clientId}`);
}

export async function createAppointmentAction(
  formData: FormData,
): Promise<ActionResult> {
  const actor = await requireUser({ permission: "crm.activity.log" });
  const parsed = createSchema.safeParse({
    opportunityId: String(formData.get("opportunityId") ?? ""),
    clientId: String(formData.get("clientId") ?? ""),
    title: String(formData.get("title") ?? ""),
    meetingType: String(formData.get("meetingType") ?? ""),
    startsAt: String(formData.get("startsAt") ?? ""),
    endsAt: String(formData.get("endsAt") ?? ""),
    location: String(formData.get("location") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });
  if (!parsed.success) {
    return { ok: false, error: "Formulaire RDV incomplet" };
  }
  if (!parsed.data.opportunityId && !parsed.data.clientId) {
    return { ok: false, error: "Sélectionnez un prospect ou un client" };
  }

  const startsAt = parseDateTime(parsed.data.startsAt);
  if (!startsAt) return { ok: false, error: "Date / heure invalide" };
  const endsAt = parsed.data.endsAt ? parseDateTime(parsed.data.endsAt) : null;
  if (parsed.data.endsAt && !endsAt) {
    return { ok: false, error: "Date / heure de fin invalide" };
  }
  if (endsAt && endsAt < startsAt) {
    return { ok: false, error: "La fin doit être après le début" };
  }

  let resolvedOpportunityId: string | null = parsed.data.opportunityId || null;
  const resolvedClientId: string | null = parsed.data.clientId || null;
  let dealOrgId: string | null = null;
  let ownerId = actor.id;

  if (resolvedOpportunityId) {
    const deal = await prisma.crmOpportunity.findUnique({
      where: { id: resolvedOpportunityId },
      select: { id: true, ownerId: true, organizationId: true },
    });
    if (!deal) return { ok: false, error: "Prospect introuvable" };
    if (!canMutateCrmDeal(actor, deal.ownerId)) {
      return { ok: false, error: "Pas le droit sur ce prospect" };
    }
    dealOrgId = deal.organizationId;
    ownerId = deal.ownerId;
  }

  if (resolvedClientId) {
    const client = await prisma.comClient.findUnique({
      where: { id: resolvedClientId },
      select: { id: true, ownerId: true, sourceOpportunityId: true },
    });
    if (!client) return { ok: false, error: "Client introuvable" };
    if (!canMutateCrmDeal(actor, client.ownerId)) {
      return { ok: false, error: "Pas le droit sur ce client" };
    }
    if (!resolvedOpportunityId) {
      ownerId = client.ownerId;
      if (client.sourceOpportunityId) {
        const linkedDeal = await prisma.crmOpportunity.findUnique({
          where: { id: client.sourceOpportunityId },
          select: { id: true, organizationId: true },
        });
        if (linkedDeal) {
          resolvedOpportunityId = linkedDeal.id;
          dealOrgId = linkedDeal.organizationId;
        }
      }
    }
  }

  const meetingType = parseMeetingType(parsed.data.meetingType);

  const appt = await prisma.$transaction(async (tx) => {
    const row = await tx.crmAppointment.create({
      data: {
        opportunityId: resolvedOpportunityId,
        clientId: resolvedClientId,
        title: parsed.data.title,
        meetingType,
        startsAt,
        endsAt,
        location: parsed.data.location || null,
        notes: parsed.data.notes || null,
        assigneeId: ownerId,
        createdById: actor.id,
        status: CrmAppointmentStatus.SCHEDULED,
      },
    });
    if (resolvedOpportunityId && dealOrgId) {
      await tx.crmActivity.create({
        data: {
          opportunityId: resolvedOpportunityId,
          organizationId: dealOrgId,
          type: CrmActivityType.NOTE,
          summary: `RDV planifié — ${parsed.data.title}`,
          body: [
            startsAt.toLocaleString("fr-FR"),
            parsed.data.location ? `Lieu : ${parsed.data.location}` : null,
            parsed.data.notes || null,
          ]
            .filter(Boolean)
            .join("\n"),
          actorId: actor.id,
        },
      });
      await tx.crmOpportunity.update({
        where: { id: resolvedOpportunityId },
        data: { lastActivityAt: new Date() },
      });
    }
    return row;
  });

  revalidateAppointmentPaths(appt.id, resolvedOpportunityId, resolvedClientId);
  return redirectWithFlash(`/crm/rdv/${appt.id}`, "Rendez-vous créé.");
}

export async function updateAppointmentAction(
  formData: FormData,
): Promise<ActionResult> {
  const actor = await requireUser({ permission: "crm.activity.log" });
  const parsed = updateSchema.safeParse({
    appointmentId: String(formData.get("appointmentId") ?? ""),
    title: String(formData.get("title") ?? ""),
    meetingType: String(formData.get("meetingType") ?? ""),
    startsAt: String(formData.get("startsAt") ?? ""),
    endsAt: String(formData.get("endsAt") ?? ""),
    location: String(formData.get("location") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });
  if (!parsed.success) return { ok: false, error: "RDV incomplet" };

  const startsAt = parseDateTime(parsed.data.startsAt);
  if (!startsAt) return { ok: false, error: "Date / heure invalide" };
  const endsAt = parsed.data.endsAt ? parseDateTime(parsed.data.endsAt) : null;
  if (parsed.data.endsAt && !endsAt) {
    return { ok: false, error: "Date / heure de fin invalide" };
  }
  if (endsAt && endsAt < startsAt) {
    return { ok: false, error: "La fin doit être après le début" };
  }

  const appt = await prisma.crmAppointment.findUnique({
    where: { id: parsed.data.appointmentId },
    include: {
      opportunity: { select: { id: true, ownerId: true, organizationId: true } },
      client: { select: { id: true, ownerId: true } },
    },
  });
  if (!appt || appt.status !== CrmAppointmentStatus.SCHEDULED) {
    return { ok: false, error: "RDV introuvable ou déjà clos" };
  }
  const ownerId =
    appt.opportunity?.ownerId ?? appt.client?.ownerId ?? appt.assigneeId;
  if (!canMutateCrmDeal(actor, ownerId)) {
    return { ok: false, error: "Pas le droit sur ce RDV" };
  }

  const meetingType = parseMeetingType(parsed.data.meetingType);

  await prisma.$transaction(async (tx) => {
    await tx.crmAppointment.update({
      where: { id: appt.id },
      data: {
        title: parsed.data.title,
        meetingType,
        startsAt,
        endsAt,
        location: parsed.data.location || null,
        notes: parsed.data.notes || null,
      },
    });
    if (appt.opportunityId && appt.opportunity) {
      await tx.crmActivity.create({
        data: {
          opportunityId: appt.opportunityId,
          organizationId: appt.opportunity.organizationId,
          type: CrmActivityType.NOTE,
          summary: "RDV modifié",
          body: `${parsed.data.title} — ${startsAt.toLocaleString("fr-FR")}`,
          actorId: actor.id,
        },
      });
    }
  });

  revalidateAppointmentPaths(appt.id, appt.opportunityId, appt.clientId);
  return { ok: true, message: "RDV mis à jour" };
}

export async function setAppointmentStatusAction(
  formData: FormData,
): Promise<ActionResult> {
  const actor = await requireUser({ permission: "crm.activity.log" });
  const id = String(formData.get("appointmentId") ?? "").trim();
  const statusRaw = String(formData.get("status") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim() || null;
  const statusParsed = z
    .nativeEnum(CrmAppointmentStatus)
    .safeParse(statusRaw);
  if (!id || !statusParsed.success) {
    return { ok: false, error: "Statut RDV invalide" };
  }
  if (statusParsed.data === CrmAppointmentStatus.SCHEDULED) {
    return { ok: false, error: "Statut invalide" };
  }

  const appt = await prisma.crmAppointment.findUnique({
    where: { id },
    include: {
      opportunity: { select: { id: true, ownerId: true, organizationId: true } },
      client: { select: { id: true, ownerId: true } },
    },
  });
  if (!appt || appt.status !== CrmAppointmentStatus.SCHEDULED) {
    return { ok: false, error: "RDV introuvable ou déjà clos" };
  }
  const ownerId =
    appt.opportunity?.ownerId ?? appt.client?.ownerId ?? appt.assigneeId;
  if (!canMutateCrmDeal(actor, ownerId)) {
    return { ok: false, error: "Pas le droit sur ce RDV" };
  }

  const now = new Date();
  const label =
    statusParsed.data === "DONE"
      ? "tenu"
      : statusParsed.data === "NO_SHOW"
        ? "absent"
        : "annulé";

  await prisma.$transaction(async (tx) => {
    await tx.crmAppointment.update({
      where: { id },
      data: {
        status: statusParsed.data,
        completedAt: now,
        outcomeNote: note,
      },
    });
    if (appt.opportunityId && appt.opportunity) {
      await tx.crmActivity.create({
        data: {
          opportunityId: appt.opportunityId,
          organizationId: appt.opportunity.organizationId,
          type: CrmActivityType.NOTE,
          summary: `RDV ${label} — ${appt.title}`,
          body: note,
          actorId: actor.id,
        },
      });
    }
  });

  revalidateAppointmentPaths(appt.id, appt.opportunityId, appt.clientId);
  return { ok: true, message: `RDV marqué ${label}` };
}
