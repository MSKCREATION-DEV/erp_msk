"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CrmActivityType, type CrmPipelineStage } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { writeAudit } from "@/lib/audit";
import { canMutateCrmDeal } from "@/lib/crm/scope";
import { normalizeUiStage } from "@/lib/crm/guide-rules";
import { STAGE_LABELS } from "@/lib/crm/labels";
import {
  uploadProspectDocumentBytes,
  type ProspectDocKind,
} from "@/lib/crm/ged-prospect";
import { ALLOWED_MIME, MAX_UPLOAD_BYTES } from "@/lib/ged/constants";
import type { ActionResult } from "@/actions/auth";

const EXTRA_ALLOWED_MIME = new Set<string>([
  ...ALLOWED_MIME,
  "application/msword",
]);

function inferMime(file: File): string {
  if (file.type && file.type !== "application/octet-stream") return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".doc")) return "application/msword";
  if (lower.endsWith(".xlsx")) {
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return file.type || "application/octet-stream";
}

const uploadSchema = z.object({
  opportunityId: z.string().min(1),
  kind: z.enum(["OFFRE", "DEVIS"]),
  note: z.string().trim().max(1000).optional(),
});

function nextStageForDoc(
  currentStage: CrmPipelineStage,
  kind: ProspectDocKind,
): CrmPipelineStage | null {
  const ui = normalizeUiStage(currentStage);
  if (kind === "OFFRE") {
    if (ui === "DEVIS_ENVOYE" || ui === "GAGNE" || ui === "QUALIFICATION") {
      return null;
    }
    return "QUALIFICATION";
  }
  if (ui === "GAGNE" || ui === "DEVIS_ENVOYE") {
    return null;
  }
  return "DEVIS_ENVOYE";
}

export async function uploadProspectDocAction(
  formData: FormData,
): Promise<ActionResult & { documentId?: string }> {
  const actor = await requireUser({ permission: "crm.access" });

  const parsed = uploadSchema.safeParse({
    opportunityId: String(formData.get("opportunityId") ?? ""),
    kind: String(formData.get("kind") ?? ""),
    note: String(formData.get("note") ?? "").trim() || undefined,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Paramètres invalides",
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Sélectionnez un fichier à déposer." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Fichier trop volumineux (max. 20 Mo)." };
  }

  const mime = inferMime(file);
  if (!EXTRA_ALLOWED_MIME.has(mime)) {
    return {
      ok: false,
      error: `Format non pris en charge (${mime}). Utilisez PDF, Word, Excel ou image.`,
    };
  }

  const deal = await prisma.crmOpportunity.findUnique({
    where: { id: parsed.data.opportunityId },
    include: {
      organization: { select: { name: true } },
    },
  });
  if (!deal) {
    return { ok: false, error: "Prospect introuvable." };
  }
  if (!canMutateCrmDeal(actor, deal.ownerId)) {
    return { ok: false, error: "Pas le droit de modifier ce prospect." };
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  let uploaded: { documentId: string; originalName: string };
  try {
    uploaded = await uploadProspectDocumentBytes({
      actorId: actor.id,
      opportunityId: deal.id,
      companyName: deal.organization.name,
      kind: parsed.data.kind,
      fileName: file.name,
      mime,
      bytes,
    });
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Échec de l’envoi vers la GED.",
    };
  }

  const targetStage = nextStageForDoc(deal.stage, parsed.data.kind);
  const now = new Date();
  const label = parsed.data.kind === "OFFRE" ? "Offre déposée" : "Devis déposé";

  await prisma.$transaction(async (tx) => {
    await tx.crmOpportunity.update({
      where: { id: deal.id },
      data: {
        lastActivityAt: now,
        ...(targetStage ? { stage: targetStage } : {}),
      },
    });

    await tx.crmActivity.create({
      data: {
        opportunityId: deal.id,
        organizationId: deal.organizationId,
        type: CrmActivityType.NOTE,
        summary: `${label} : ${uploaded.originalName}`,
        body: parsed.data.note ?? null,
        actorId: actor.id,
        occurredAt: now,
      },
    });
  });

  await writeAudit({
    actorId: actor.id,
    action:
      parsed.data.kind === "OFFRE"
        ? "crm.prospect.upload_offre"
        : "crm.prospect.upload_devis",
    entityType: "crm_opportunity",
    entityId: deal.id,
    metadata: {
      documentId: uploaded.documentId,
      fileName: uploaded.originalName,
      stageUpdatedTo: targetStage,
    },
  });

  revalidatePath("/crm");
  revalidatePath("/crm/prospects");
  revalidatePath(`/crm/prospects/${deal.id}`);
  revalidatePath("/crm/relances");
  revalidatePath("/commercial");

  const stageMsg = targetStage
    ? ` Statut passé à « ${STAGE_LABELS[targetStage]} ».`
    : "";
  return {
    ok: true,
    documentId: uploaded.documentId,
    message: `${label}.${stageMsg}`,
  };
}
