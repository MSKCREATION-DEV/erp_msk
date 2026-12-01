"use client";

import { useActionState, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  createSvLate,
  updateSvLate,
  type SvHrActionState,
} from "@/actions/suivi/hr";
import { FormShell } from "@/components/ui/form-shell";
import { FormSteps } from "@/components/ui/form-steps";
import { FieldLabel } from "@/components/ui/field-label";
import { Button } from "@/components/ui/button";
import { OptionPickerSingle } from "@/components/ui/option-picker-modal";
import type { OptionPickerItem } from "@/components/ui/option-picker-modal";
import { useActionStateToast } from "@/hooks/use-action-state-toast";
import { useSafeStep } from "@/hooks/use-safe-step";
import { normalizeSvTimeInput } from "@/lib/suivi/hr";
import { cn } from "@/lib/utils";

type Initial = {
  employeeId?: string;
  lateDate?: string;
  expectedTime?: string;
  arrivedTime?: string;
  note?: string | null;
};

const STEPS = [
  { id: "collab", label: "Collaborateur" },
  { id: "horaire", label: "Horaire" },
  { id: "recap", label: "Confirmation" },
] as const;

export function SvLateForm({
  mode,
  lateId,
  employeeOptions,
  initial,
}: {
  mode: "create" | "edit";
  lateId?: string;
  employeeOptions: OptionPickerItem[];
  initial?: Initial;
}) {
  const action =
    mode === "create" ? createSvLate : updateSvLate.bind(null, lateId!);

  const [state, formAction, pending] = useActionState<
    SvHrActionState,
    FormData
  >(action, null);
  useActionStateToast(state);

  const [step, setStep] = useSafeStep(mode === "edit" ? 1 : 0);
  const [employeeId, setEmployeeId] = useState<string | null>(
    initial?.employeeId ?? null,
  );
  const [lateDate, setLateDate] = useState(initial?.lateDate ?? "");
  const [expectedTime, setExpectedTime] = useState(
    initial?.expectedTime ?? "08:00",
  );
  const [arrivedTime, setArrivedTime] = useState(initial?.arrivedTime ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [stepError, setStepError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const employeeLabel =
    employeeOptions.find((o) => o.value === employeeId)?.label ?? "—";
  const stepId = STEPS[step]?.id;
  const showCollab =
    stepId === "collab" || (stepId === "horaire" && mode === "edit");
  const showHoraire = stepId === "horaire";
  const showRecap = stepId === "recap";

  function validateStep(index: number): boolean {
    const id = STEPS[index]?.id;
    if (id === "collab" && !employeeId) {
      setStepError("Choisissez un collaborateur.");
      return false;
    }
    if (id === "horaire") {
      if (!employeeId) {
        setStepError("Choisissez un collaborateur.");
        return false;
      }
      if (!lateDate || !arrivedTime) {
        setStepError("Date et heure d’arrivée obligatoires.");
        return false;
      }
    }
    setStepError(null);
    return true;
  }

  function goNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function submitForm() {
    if (step < STEPS.length - 1) return;
    const form = formRef.current;
    if (!form) return;
    formAction(new FormData(form));
  }

  /** Bloque tout submit natif (Enter / type-flip Continuer→submit). */
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
  }

  return (
    <form ref={formRef} action={formAction} onSubmit={onSubmit}>
      <input type="hidden" name="employeeId" value={employeeId ?? ""} />
      <input type="hidden" name="lateDate" value={lateDate} />
      <input type="hidden" name="expectedTime" value={expectedTime} />
      <input type="hidden" name="arrivedTime" value={arrivedTime} />
      <input type="hidden" name="note" value={note} />

      <FormShell
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Footer toujours monté — swap démonte → removeChild. */}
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
                href="/suivi/retards"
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
                disabled={pending || step >= STEPS.length - 1}
                hidden={step >= STEPS.length - 1}
                aria-hidden={step >= STEPS.length - 1}
                className={cn(step >= STEPS.length - 1 && "hidden")}
                onClick={goNext}
              >
                Continuer
              </Button>
              <Button
                key="step-submit"
                type="button"
                disabled={pending || step < STEPS.length - 1}
                hidden={step < STEPS.length - 1}
                aria-hidden={step < STEPS.length - 1}
                className={cn(step < STEPS.length - 1 && "hidden")}
                onClick={submitForm}
              >
                {pending
                  ? "Enregistrement…"
                  : mode === "create"
                    ? "Enregistrer le retard"
                    : "Enregistrer les modifications"}
              </Button>
            </div>
          </div>
        }
      >
        <FormSteps
          steps={[...STEPS]}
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
          className={cn(
            "mt-4 text-sm text-msk-coral",
            !stepError && "hidden",
          )}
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
            Étapes toujours montées (cachées). Date/time : JAMAIS disabled
            selon l’étape (seulement pending) — disabled + autofill Brave
            → removeChild. inert + hidden pour bloquer l’interaction.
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
            key="step-horaire"
            hidden={!showHoraire}
            aria-hidden={!showHoraire}
            inert={!showHoraire ? true : undefined}
            className={cn("space-y-5", !showHoraire && "hidden")}
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="lateDate" required>
                  Date
                </FieldLabel>
                <input
                  id="lateDate"
                  type="date"
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                  value={lateDate}
                  onChange={(e) => setLateDate(e.target.value)}
                  disabled={pending}
                  tabIndex={showHoraire ? undefined : -1}
                />
              </div>
              <div>
                <FieldLabel htmlFor="expectedTime">Heure prévue</FieldLabel>
                <input
                  id="expectedTime"
                  type="time"
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                  value={expectedTime}
                  onChange={(e) => {
                    const n = normalizeSvTimeInput(e.target.value);
                    setExpectedTime(n ?? e.target.value);
                  }}
                  disabled={pending}
                  tabIndex={showHoraire ? undefined : -1}
                />
              </div>
              <div>
                <FieldLabel htmlFor="arrivedTime" required>
                  Heure d’arrivée
                </FieldLabel>
                <input
                  id="arrivedTime"
                  type="time"
                  className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                  value={arrivedTime}
                  onChange={(e) => {
                    const n = normalizeSvTimeInput(e.target.value);
                    setArrivedTime(n ?? e.target.value);
                  }}
                  disabled={pending}
                  tabIndex={showHoraire ? undefined : -1}
                />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="note">Note</FieldLabel>
              <textarea
                id="note"
                rows={3}
                className="mt-1.5 w-full rounded-lg border border-msk-ink/10 bg-white px-3 py-2 text-sm"
                placeholder="Ex. embouteillage, rendez-vous médical…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={pending}
                tabIndex={showHoraire ? undefined : -1}
              />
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
                Date
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {lateDate || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Prévu
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {expectedTime || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Arrivée
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {arrivedTime || "—"}
              </dd>
            </div>
            <div
              key="recap-note"
              hidden={!note}
              aria-hidden={!note}
              className={cn("sm:col-span-2", !note && "hidden")}
            >
              <dt className="text-xs uppercase tracking-caps text-msk-ink/45">
                Note
              </dt>
              <dd className="mt-0.5">{note}</dd>
            </div>
          </dl>
        </div>
      </FormShell>
    </form>
  );
}
