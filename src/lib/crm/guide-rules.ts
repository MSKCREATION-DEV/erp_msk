import type { CrmActivityType, CrmPipelineStage } from "@/generated/prisma/client";

/**
 * Seuil informatif « Relancé N× » (badge) — n’bloque plus le passage PERDU.
 * Aligné LOT-G — voir `OUTREACH_ACTIVITY_TYPES` dans follow-up-count.ts.
 */
export const MIN_ACTIVITIES_BEFORE_LOST = 3;

/** Canaux autorisés au passage Contacté (LOT-B Direction). */
export const CONTACT_STAGE_CHANNELS = [
  "APPEL",
  "WHATSAPP",
  "INSTAGRAM",
  "LINKEDIN",
  "EMAIL",
  "AUTRE",
] as const satisfies readonly CrmActivityType[];

export type ContactStageChannel = (typeof CONTACT_STAGE_CHANNELS)[number];

/** Longueur min. du commentaire au passage Contacté. */
export const CONTACT_COMMENT_MIN_LEN = 10;

/** Longueur min. du commentaire obligatoire au passage Perdu. */
export const LOSS_NOTE_MIN_LEN = CONTACT_COMMENT_MIN_LEN;

/** Longueur min. de la note explicative obligatoire au passage Clôturé. */
export const CLOSE_NOTE_MIN_LEN = 10;

/** Stages où une date de relance est obligatoire. */
export function followUpRequiredForStage(stage: CrmPipelineStage): boolean {
  return (
    stage !== "GAGNE" &&
    stage !== "PERDU" &&
    stage !== "CLOTURE" &&
    stage !== "NOUVEAU"
  );
}

export function normalizeUiStage(stage: CrmPipelineStage): CrmPipelineStage {
  return stage === "NEGOCIATION" ? "DEVIS_ENVOYE" : stage;
}

/**
 * « Transformer en client » — accessible dès n’importe quel statut ouvert.
 * Cas terrain : connaissance / recommandation qui décide de signer sans passer
 * par Intéressé ni relance. Perdu et Clôturé sont exclus (dossiers clos).
 */
export function canTransformProspectToClient(
  stage: CrmPipelineStage,
): boolean {
  const ui = normalizeUiStage(stage);
  return ui !== "PERDU" && ui !== "CLOTURE";
}

/** Transition *vers* Contacté (pas si déjà Contacté). */
export function isEnteringContacte(
  from: CrmPipelineStage,
  to: CrmPipelineStage,
): boolean {
  return normalizeUiStage(to) === "CONTACTE" && normalizeUiStage(from) !== "CONTACTE";
}
