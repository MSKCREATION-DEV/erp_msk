ALTER TABLE "crm_appointments" ALTER COLUMN "opportunityId" DROP NOT NULL;
ALTER TABLE "crm_appointments" ADD COLUMN IF NOT EXISTS "clientId" TEXT;
ALTER TABLE "crm_appointments" ADD COLUMN IF NOT EXISTS "meetingType" TEXT;
ALTER TABLE "crm_appointments" ADD COLUMN IF NOT EXISTS "outcomeNote" TEXT;
CREATE INDEX IF NOT EXISTS "crm_appointments_clientId_idx" ON "crm_appointments"("clientId");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'crm_appointments_clientId_fkey') THEN
    ALTER TABLE "crm_appointments" ADD CONSTRAINT "crm_appointments_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "com_clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
