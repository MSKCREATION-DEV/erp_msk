"use client";

import { useActionState, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  createSvAbsence,
  updateSvAbsence,
  type SvHrActionState,
} from "@/actions/suivi/hr";
import { AbsenceJustificatifPicker } from "@/components/suivi/absence-justificatif-picker";
import { FormShell } from "@/components/ui/form-shell";
import { FormSteps } from "@/components/ui/form-steps";
import { FieldLabel } from "@/components/ui/field-label";
import { Button } from "@/components/ui/button";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { OptionPickerSingle } from "@/components/ui/option-picker-modal";
import type { OptionPickerItem } from "@/components/ui/option-picker-modal";
import {
  SV_ABSENCE_REASON_LABEL,
  SV_ABSENCE_REASON_OPTIONS,
  SV_ABSENCE_STATUS_LABEL,
} from "@/lib/suivi/labels";
import {
  assertJustifiedRequiresGed,
  normalizeSvTimeInput,
  SV_ABSENCE_JUSTIFIED_REQUIRES_GED,
  type SvAbsenceSpanKind,
} from "@/lib/suivi/hr";
import type { SvAbsenceReason, SvAbsenceStatus } from "@/generated/prisma/client";
import { useActionStateToast } from "@/hooks/use-action-state-toast";
import { useSafeStep } from "@/hooks/use-safe-step";
import { cn } from "@/lib/utils";

type Initial = {
  employeeId?: string;
  reason?: SvAbsenceReason;
  reasonNote?: string | null;
  spanKind?: SvAbsenceSpanKind;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  deductLeave?: boolean;
  deductLeaveNote?: string | null;
  status?: SvAbsenceStatus;
  hasGed?: boolean;
};

const CREATE_STEPS = [
  { id: "collab", label: "Collaborateur" },
  { id: "details", label: "Absence" },
  { id: "justif", label: "Justificatif" },
  { id: "recap", label: "Confirmation" },
] as const;

const EDIT_STEPS = [
  { id: "details", label: "Absence" },
  { id: "justif", label: "Justificatif" },
  { id: "recap", label: "Confirmation" },
] as const;

export function SvAbsenceForm({
  mode,
  absenceId,
  employeeOptions,
  initial,
  initialStep = 0,
}: {
  mode: "create" | "edit";
  absenceId?: string;
  employeeOptions: OptionPickerItem[];
  initial?: Initial;
  /** Index d’étape (ex. 1 = Justificatif en édition). */
  initialStep?: number;
}) {
  const action =
    mode === "create"
      ? createSvAbsence
      : updateSvAbsence.bind(null, absenceId!);

  const [state, formAction, pending] = useActionState<
    SvHrActionState,
    FormData
  >(action, null);
  useActionStateToast(state);

  const steps = mode === "create" ? CREATE_STEPS : EDIT_STEPS;
  const [step, setStep] = useSafeStep(
    Math.min(Math.max(0, initialStep), steps.length - 1),
  );
  const [employeeId, setEmployeeId] = useState<string | null>(
    initial?.employeeId ?? null,
  );
  const [reason, setReason] = useState<SvAbsenceReason>(
    initial?.reason ?? "MALADIE",
  );
  const [reasonNote, setReasonNote] = useState(initial?.reasonNote ?? "");
  const [spanKind, setSpanKind] = useState<SvAbsenceSpanKind>(
    initial?.spanKind ?? "FULL",
  );
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [startTime, setStartTime] = useState(initial?.startTime ?? "12:00");
  const [endTime, setEndTime] = useState(initial?.endTime ?? "17:00");
  const [deductLeave, setDeductLeave] = useState(
    initial?.deductLeave ? "1" : "0",
  );
  const [deductLeaveNote, setDeductLeaveNote] = useState(
    initial?.deductLeaveNote ?? "",
  );
  const [status, setStatus] = useState<SvAbsenceStatus>(
    initial?.status ?? "ENREGISTREE",
  );
  /** Fichier confirmé (pas seulement choisi) — réinjecté au submit. */
  const [file, setFile] = useState<File | null>(null);
  /** Create : cocher Justifiée après confirm fichier (défaut oui). */
  const [wantJustified, setWantJustified] = useState(true);
  const [stepError, setStepError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const hasGed = Boolean(initial?.hasGed);
  const hasJustificatif = hasGed || Boolean(file);

  function onFileConfirmed(next: File | null) {
    setFile(next);
    setStepError(null);
    if (!next && status === "JUSTIFIEE" && !hasGed) {
      setStatus("ENREGISTREE");
    }
  }

  const employeeLabel =
    employeeOptions.find((o) => o.value === employeeId)?.label ?? "—";
  const activeStepId = steps[step]?.id;
  const showCollab = activeStepId === "collab";
  const showDetails = activeStepId === "details";
  const showJustif = activeStepId === "justif";
  const showRecap = activeStepId === "recap";

  function onStatusChange(next: SvAbsenceStatus) {
    if (next === "JUSTIFIEE" && !hasJustificatif) {
      setStepError(SV_ABSENCE_JUSTIFIED_REQUIRES_GED);
      return;
    }
    setStatus(next);
    setStepError(null);
  }

  function validateStep(index: number): boolean {
    const stepId = steps[index]?.id;
    if (stepId === "collab") {
      if (!employeeId) {
        setStepError("Choisissez un collaborateur.");
        return false;
      }
    }
    if (stepId === "details") {
      if (mode === "edit" && !employeeId) {
        setStepError("Choisissez un collaborateur.");
        return false;
      }
      if (!startDate) {
        setStepError(
          spanKind === "PARTIAL"
            ? "Indiquez la date de l’absence."
            : "Indiquez la date de début.",
        );
        return false;
      }
      if (spanKind === "PARTIAL") {
        const from = normalizeSvTimeInput(startTime);
        const to = normalizeSvTimeInput(endTime);
        if (!from || !to) {
          setStepError("Indiquez l’heure de début et l’heure de fin.");
          return false;
        }
        if (to <= from) {
          setStepError("L’heure de fin doit être après l’heure de début.");
          return false;
        }
      } else {
        if (!endDate) {
          setStepError("Indiquez la date de fin.");
          return false;
        }
        if (endDate < startDate) {
          setStepError("La fin doit être après ou égale au début.");
          return false;
        }
      }
      if (reason === "AUTRE" && !reasonNote.trim()) {
        setStepError("Précisez le motif (Autre).");
        return false;
      }
      if (deductLeave === "1" && !deductLeaveNote.trim()) {
        setStepError(
          "Note obligatoire si vous cochez « déduire des congés ».",
        );
        return false;
      }
    }
    if (stepId === "justif") {
      if (mode === "edit") {
        const err = assertJustifiedRequiresGed(status, hasJustificatif);
        if (err) {
          setStepError(err);
          return false;
        }
      }
    }
    if (stepId === "recap" && mode === "edit") {
      const err = assertJustifiedRequiresGed(status, hasJustificatif);
      if (err) {
        setStepError(err);
        return false;
      }
    }
    setStepError(null);
    return true;
  }

  function goNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(s + 1, steps.length - 1));
  }

  function submitForm() {
    if (step < steps.length - 1) return;
    if (mode === "edit") {
      const err = assertJustifiedRequiresGed(status, hasJustificatif);
      if (err) {
        setStepError(err);
        return;
      }
    }
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    // Réinjecte le fichier confirmé (démonté hors étape upload / Confirmation).
    if (file) {
      fd.set("file", file);
    } else {
      fd.delete("file");
    }
    if (mode === "create" && file && wantJustified) {
      fd.set("status", "JUSTIFIEE");
    }
    formAction(fd);
  }

  /** Bloque tout submit natif (Enter / type-flip Continuer→submit). */
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
  }

  const createStatusLabel =
    file && wantJustified
      ? SV_ABSENCE_STATUS_LABEL.JUSTIFIEE
      : SV_ABSENCE_STATUS_LABEL.ENREGISTREE;

  return (
    <form
      ref={formRef}
      action={formAction}
      encType="multipart/form-data"
      onSubmit={onSubmit}
    >
      <input type="hidden" name="employeeId" value={employeeId ?? ""} />
      <input type="hidden" name="reason" value={reason} />
      <input type="hidden" name="reasonNote" value={reasonNote} />
      <input type="hidden" name="spanKind" value={spanKind} />
      <input type="hidden" name="startDate" value={startDate} />
      <input
        type="hidden"
        name="endDate"
        value={spanKind === "PARTIAL" ? startDate : endDate}
      />
      <input
        type="hidden"
        name="startTime"
        value={spanKind === "PARTIAL" ? startTime : ""}
      />
      <input
        type="hidden"
        name="endTime"
        value={spanKind === "PARTIAL" ? endTime : ""}
      />
      <input type="hidden" name="deductLeave" value={deductLeave} />
      <input type="hidden" name="deductLeaveNote" value={deductLeaveNote} />
      {mode === "edit" ? (
        <input type="hidden" name="status" value={status} />
      ) : null}

      <FormShell
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/*
              Footer toujours monté (caché) — swap Annuler↔Retour /
              Continuer↔Submit démonte des nœuds près du form → removeChild.
            */}
            <div className="flex gap-2">
              <Button
                key="footer-back"
                type="button"
                variant="secondary"
                disabled={pending || step === 0}
                hidden={step === 0}
                aria-hidden={step === 0}
                className={cn(step === 0 && "hidden")}
                onClick={() => setStep((s) => s - 1)}
              >
                Retour
              </Button>
              <Link
                key="footer-cancel"
                href="/suivi/absences"
                hidden={step > 0}
                aria-hidden={step > 0}
                tabIndex={step > 0 ? -1 : undefined}
                className={cn(
                  "inline-flex h-10 items-center rounded-lg border border-msk-ink/10 bg-white px-4 text-sm font-medium text-msk-ink hover:bg-msk-chalk",
                  step > 0 && "hidden",
                )}
              >
                Annuler
              </Link>
            </div>
            <div className="flex gap-2">
              <Button
                key="step-next"
                type="button"
                disabled={pending || step >= steps.length - 1}
                hidden={step >= steps.length - 1}
                aria-hidden={step >= steps.length - 1}
                className={cn(step >= steps.length - 1 && "hidden")}
                onClick={goNext}
              >
                Continuer
              </Button>
              <Button
                key="step-submit"
                type="button"
                disabled={pending || step < steps.length - 1}
                hidden={step < steps.length - 1}
                aria-hidden={step < steps.length - 1}
                className={cn(step < steps.length - 1 && "hidden")}
                onClick={submitForm}
              >
                {pending
                  ? "Enregistrement…"
                  : mode === "create"
                    ? "Enregistrer l’absence"
                    : "Enregistrer les modifications"}
              </Button>
            </div>
          </div>
        }
      >
        <FormSteps
          steps={[...steps]}
          currentIndex={step}
          onGoTo={(i) => {
            if (i < step) {
              setStepError(null);
              setStep(i);
            }
          }}
        />

        <p
          key="step-error"
          hidden={!stepError}
          aria-hidden={!stepError}
          role={stepError ? "alert" : undefined}
          className={cn("mt-4 text-sm text-msk-coral", !stepError && "hidden")}
        >
          {stepError ?? ""}
        </p>
        <p
          key="action-error"
          hidden={!state || state.ok}
          aria-hidden={!state || state.ok}
          role={state && !state.ok ? "alert" : undefined}
          className={cn(
            "mt-4 text-sm text-msk-coral",
            (!state || state.ok) && "hidden",
          )}
        >
          {state && !state.ok ? state.error : ""}
        </p>

        <div className="mt-6 space-y-5">
          {/*
            Étapes toujours montées. Date : jamais disabled selon l’étape
            (seulement pending) — disabled + autofill → removeChild.
          */}
          <div
            key="step-collab"
            hidden={!showCollab}
            aria-hidden={!showCollab}
            inert={!showCollab ? true : undefined}
            className={cn(!showCollab && "hidden")}
          >
            <OptionPickerSingle
              label="Collaborateur"
              required
              options={employeeOptions}
              value={employeeId}
              onChange={(id) => {
                setEmployeeId(id);
                setStepError(null);
              }}
              disabled={pending || !showCollab}
              placeholder="Choisir un collaborateur"
              modalTitle="Collaborateur concerné"
            />
          </div>

          <div
            key="step-details"
            hidden={!showDetails}
            aria-hidden={!showDetails}
            inert={!showDetails ? true : undefined}
            className={cn("space-y-5", !showDetails && "hidden")}
          >
            <div
              key="details-collab-edit"
              hidden={mode !== "edit"}
              aria-hidden={mode !== "edit"}
              className={cn(mode !== "edit" && "hidden")}
            >
              <OptionPickerSingle
                label="Collaborateur"
                required
                options={employeeOptions}
                value={employeeId}
                onChange={setEmployeeId}
                disabled={pending || !showDetails || mode !== "edit"}
                placeholder="Choisir un collaborateur"
                modalTitle="Collaborateur concerné"
              />
            </div>

            <div>
              <FieldLabel required>Motif</FieldLabel>
              <ChoiceCards
                name="reason_ui"
                columns={3}
                value={reason}
                onChange={setReason}
                disabled={pending || !showDetails}
                options={SV_ABSENCE_REASON_OPTIONS}
              />
            </div>

            <div>
              <FieldLabel required>Type de durée</FieldLabel>
              <p className="mt-1 text-xs text-msk-ink/50">
                Urgence l’après-midi ? Choisissez « Partie de journée » (ex.
                12 h → 17 h).
              </p>
              <div className="mt-2">
                <ChoiceCards
                  name="span_kind_ui"
                  columns={2}
                  value={spanKind}
                  onChange={(v) => {
                    const next = v as SvAbsenceSpanKind;
                    setSpanKind(next);
                    if (next === "PARTIAL" && startDate) {
                      setEndDate(startDate);
                    }
                  }}
                  disabled={pending || !showDetails}
                  options={[
                    {
                      value: "FULL",
                      label: "Journée(s) entière(s)",
                    },
                    {
                      value: "PARTIAL",
                      label: "Partie de journée",
                    },
                  ]}
                />
              </div>
            </div>

            {/* Journée(s) : début + fin — toujours monté, caché si partiel. */}
            <div
              key="span-full-dates"
              hidden={spanKind !== "FULL"}
              aria-hidden={spanKind !== "FULL"}
              className={cn(
                "grid gap-4 sm:grid-cols-2",
                spanKind !== "FULL" && "hidden",
              )}
            >
              <div>
                <FieldLabel htmlFor="startDateFull" required>
                  Début
                </FieldLabel>
                <input
                  id="startDateFull"
                  type="date"
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                  value={startDate}
                  onChange={(e) => {
                    const v = e.target.value;
                    setStartDate(v);
                    if (!endDate || endDate < v) setEndDate(v);
                  }}
                  disabled={pending}
                  tabIndex={showDetails && spanKind === "FULL" ? undefined : -1}
                />
              </div>
              <div>
                <FieldLabel htmlFor="endDateFull" required>
                  Fin
                </FieldLabel>
                <input
                  id="endDateFull"
                  type="date"
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={pending}
                  tabIndex={showDetails && spanKind === "FULL" ? undefined : -1}
                />
              </div>
            </div>

            {/* Partie de journée : 1 date + heures — toujours monté. */}
            <div
              key="span-partial"
              hidden={spanKind !== "PARTIAL"}
              aria-hidden={spanKind !== "PARTIAL"}
              className={cn(
                "grid gap-4 sm:grid-cols-3",
                spanKind !== "PARTIAL" && "hidden",
              )}
            >
              <div>
                <FieldLabel htmlFor="startDatePartial" required>
                  Date
                </FieldLabel>
                <input
                  id="startDatePartial"
                  type="date"
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                  value={startDate}
                  onChange={(e) => {
                    const v = e.target.value;
                    setStartDate(v);
                    setEndDate(v);
                  }}
                  disabled={pending}
                  tabIndex={
                    showDetails && spanKind === "PARTIAL" ? undefined : -1
                  }
                />
              </div>
              <div>
                <FieldLabel htmlFor="startTimePartial" required>
                  De
                </FieldLabel>
                <input
                  id="startTimePartial"
                  type="time"
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm tabular-nums"
                  value={startTime}
                  onChange={(e) => {
                    const n = normalizeSvTimeInput(e.target.value);
                    setStartTime(n ?? e.target.value);
                  }}
                  disabled={pending}
                  tabIndex={
                    showDetails && spanKind === "PARTIAL" ? undefined : -1
                  }
                />
              </div>
              <div>
                <FieldLabel htmlFor="endTimePartial" required>
                  À
                </FieldLabel>
                <input
                  id="endTimePartial"
                  type="time"
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm tabular-nums"
                  value={endTime}
                  onChange={(e) => {
                    const n = normalizeSvTimeInput(e.target.value);
                    setEndTime(n ?? e.target.value);
                  }}
                  disabled={pending}
                  tabIndex={
                    showDetails && spanKind === "PARTIAL" ? undefined : -1
                  }
                />
              </div>
            </div>

            <div>
              <FieldLabel
                htmlFor="reasonNote"
                required={reason === "AUTRE"}
              >
                {reason === "AUTRE" ? "Préciser le motif" : "Précision"}
              </FieldLabel>
              <textarea
                id="reasonNote"
                rows={reason === "AUTRE" ? 3 : 2}
                className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                placeholder={
                  reason === "AUTRE"
                    ? "Obligatoire — ex. rendez-vous administratif…"
                    : "Optionnel — ex. arrêt médical…"
                }
                value={reasonNote}
                onChange={(e) => setReasonNote(e.target.value)}
                disabled={pending}
                tabIndex={showDetails ? undefined : -1}
              />
            </div>

            <div>
              <FieldLabel>Déduire des congés ?</FieldLabel>
              <p className="mt-1 text-xs text-msk-ink/50">
                Trace uniquement dans Suivi — ne modifie pas le solde congés
                RH.
              </p>
              <div className="mt-2">
                <ChoiceCards
                  name="deduct_ui"
                  columns={2}
                  value={deductLeave}
                  onChange={setDeductLeave}
                  disabled={pending || !showDetails}
                  options={[
                    { value: "0", label: "Non" },
                    { value: "1", label: "Oui — à tracer" },
                  ]}
                />
              </div>
              <div
                key="deduct-leave-note"
                hidden={deductLeave !== "1"}
                aria-hidden={deductLeave !== "1"}
                className={cn("mt-3", deductLeave !== "1" && "hidden")}
              >
                <FieldLabel htmlFor="deductLeaveNote" required>
                  Note congés
                </FieldLabel>
                <textarea
                  id="deductLeaveNote"
                  rows={2}
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                  placeholder="Ex. 2 jours à déduire manuellement en RH"
                  value={deductLeaveNote}
                  onChange={(e) => setDeductLeaveNote(e.target.value)}
                  disabled={pending || deductLeave !== "1"}
                  tabIndex={
                    showDetails && deductLeave === "1" ? undefined : -1
                  }
                />
              </div>
            </div>

            <div
              key="details-status-edit"
              hidden={mode !== "edit"}
              aria-hidden={mode !== "edit"}
              className={cn(mode !== "edit" && "hidden")}
            >
              <FieldLabel>Statut</FieldLabel>
              <p className="mt-1 text-xs text-msk-ink/50">
                {SV_ABSENCE_JUSTIFIED_REQUIRES_GED}.
              </p>
              <div className="mt-2">
                <ChoiceCards
                  name="status_ui"
                  columns={2}
                  value={status}
                  onChange={onStatusChange}
                  disabled={pending || !showDetails || mode !== "edit"}
                  options={(
                    [
                      "ENREGISTREE",
                      "JUSTIFIEE",
                      "NON_JUSTIFIEE",
                    ] as SvAbsenceStatus[]
                  ).map((v) => ({
                    value: v,
                    label: SV_ABSENCE_STATUS_LABEL[v],
                    description:
                      v === "JUSTIFIEE" && !hasJustificatif
                        ? "Justificatif requis"
                        : undefined,
                  }))}
                />
              </div>
              <p
                hidden={hasJustificatif}
                aria-hidden={hasJustificatif}
                className={cn(
                  "mt-2 text-xs text-msk-ink/45",
                  hasJustificatif && "hidden",
                )}
              >
                Sans justificatif : Enregistrée ou Non justifiée. Pour
                Justifiée, confirmez un fichier à l’étape suivante puis
                revenez sur ce choix.
              </p>
            </div>
          </div>

          <div
            key="step-justif"
            hidden={!showJustif}
            aria-hidden={!showJustif}
            inert={!showJustif ? true : undefined}
            className={cn("space-y-4", !showJustif && "hidden")}
          >
            <p className="text-sm text-msk-ink/60">
              {hasGed
                ? "Un justificatif est déjà lié. Vous pouvez en confirmer un nouveau."
                : mode === "create"
                  ? "Optionnel — choisissez un fichier, vérifiez-le, puis confirmez. Rien n’est envoyé tant que vous n’enregistrez pas l’absence."
                  : "Ajoutez un justificatif (PDF ou image) pour pouvoir marquer l’absence Justifiée."}
            </p>

            <AbsenceJustificatifPicker
              confirmedFile={file}
              onConfirmedChange={onFileConfirmed}
              disabled={pending || !showJustif}
              required={
                mode === "edit" && status === "JUSTIFIEE" && !hasGed
              }
              hint="PDF ou image — max 8 Mo. Confirmez le fichier avant de continuer."
            />

            {/* Create/edit : toujours montés (mode fixe) — cacher, ne pas démonter. */}
            <label
              key="want-justified"
              hidden={mode !== "create" || !file}
              aria-hidden={mode !== "create" || !file}
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-lg border border-msk-ink/8 bg-white px-3 py-2.5",
                (mode !== "create" || !file) && "hidden",
              )}
            >
              <input
                type="checkbox"
                className="mt-0.5 size-4 rounded border-msk-ink/20 text-msk-blue focus:ring-msk-blue/30"
                checked={wantJustified}
                disabled={
                  pending || !showJustif || !file || mode !== "create"
                }
                onChange={(e) => setWantJustified(e.target.checked)}
              />
              <span className="text-sm text-msk-ink">
                <span className="font-medium">
                  Marquer l’absence Justifiée
                </span>
                <span className="mt-0.5 block text-xs text-msk-ink/50">
                  À l’enregistrement, le fichier sera lié en GED.
                </span>
              </span>
            </label>

            <div
              key="status-justif"
              hidden={mode !== "edit"}
              aria-hidden={mode !== "edit"}
              className={cn(mode !== "edit" && "hidden")}
            >
              <FieldLabel>Statut</FieldLabel>
              <p className="mt-1 text-xs text-msk-ink/50">
                {SV_ABSENCE_JUSTIFIED_REQUIRES_GED}.
              </p>
              <div className="mt-2">
                <ChoiceCards
                  name="status_justif_ui"
                  columns={2}
                  value={status}
                  onChange={onStatusChange}
                  disabled={pending || !showJustif || mode !== "edit"}
                  options={(
                    [
                      "ENREGISTREE",
                      "JUSTIFIEE",
                      "NON_JUSTIFIEE",
                    ] as SvAbsenceStatus[]
                  ).map((v) => ({
                    value: v,
                    label: SV_ABSENCE_STATUS_LABEL[v],
                    description:
                      v === "JUSTIFIEE" && !hasJustificatif
                        ? "Justificatif requis"
                        : undefined,
                  }))}
                />
              </div>
            </div>
          </div>

          <dl
            key="step-recap"
            hidden={!showRecap}
            aria-hidden={!showRecap}
            inert={!showRecap ? true : undefined}
            className={cn(
              "grid gap-3 text-sm sm:grid-cols-2",
              !showRecap && "hidden",
            )}
          >
            <div>
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Collaborateur
              </dt>
              <dd className="mt-0.5 font-medium">{employeeLabel}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Motif
              </dt>
              <dd className="mt-0.5 font-medium">
                {SV_ABSENCE_REASON_LABEL[reason]}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Période
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {spanKind === "PARTIAL"
                  ? `${startDate || "—"} · ${startTime || "—"} → ${endTime || "—"}`
                  : `${startDate || "—"} → ${endDate || "—"}`}
              </dd>
              <dd className="mt-0.5 text-xs text-msk-ink/50">
                {spanKind === "PARTIAL"
                  ? "Partie de journée"
                  : "Journée(s) entière(s)"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Congés
              </dt>
              <dd className="mt-0.5 font-medium">
                {deductLeave === "1"
                  ? `Oui — ${deductLeaveNote || "note à préciser"}`
                  : "Non"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Statut
              </dt>
              <dd className="mt-0.5 font-medium">
                {mode === "create"
                  ? createStatusLabel
                  : SV_ABSENCE_STATUS_LABEL[status]}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Justificatif
              </dt>
              <dd className="mt-0.5 font-medium">
                {file
                  ? `Confirmé : ${file.name}`
                  : hasGed
                    ? "Déjà lié"
                    : "Aucun"}
              </dd>
            </div>
            <div
              key="recap-note"
              hidden={!reasonNote}
              aria-hidden={!reasonNote}
              className={cn("sm:col-span-2", !reasonNote && "hidden")}
            >
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Précision
              </dt>
              <dd className="mt-0.5">{reasonNote}</dd>
            </div>
          </dl>
        </div>
      </FormShell>
    </form>
  );
}
