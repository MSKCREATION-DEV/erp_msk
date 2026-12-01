-- Absences Suivi : plage horaire optionnelle (partie de journée).
-- null/null = journée(s) entière(s) ; les deux renseignés = même jour + heures.

ALTER TABLE "sv_absences" ADD COLUMN "startTime" TIMESTAMP(3);
ALTER TABLE "sv_absences" ADD COLUMN "endTime" TIMESTAMP(3);
