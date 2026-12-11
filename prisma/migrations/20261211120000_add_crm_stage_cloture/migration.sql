-- Migration 100% additive : statut CLOTURE + note/date de clôture sur crm_opportunities.
ALTER TYPE "CrmPipelineStage" ADD VALUE IF NOT EXISTS 'CLOTURE';
ALTER TABLE "crm_opportunities" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP(3);
ALTER TABLE "crm_opportunities" ADD COLUMN IF NOT EXISTS "closeNote" TEXT;
