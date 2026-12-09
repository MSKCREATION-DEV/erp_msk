"use client";

import { useActionState, useState, type KeyboardEvent } from "react";
import { Check, Circle } from "lucide-react";
import { changePasswordAction, type ActionResult } from "@/actions/auth";
import {
  PASSWORD_MIN_LENGTH,
  evaluatePassword,
} from "@/lib/auth/password-rules";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/ui/field-label";
import { PasswordInput } from "@/components/ui/password-input";
import { useActionStateToast } from "@/hooks/use-action-state-toast";
import { cn } from "@/lib/utils";

const STRENGTH_LABEL: Record<
  ReturnType<typeof evaluatePassword>["strength"],
  string
> = {
  empty: "",
  weak: "Faible",
  medium: "Moyen",
  strong: "Solide",
};

export function ChangePasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [capsLock, setCapsLock] = useState(false);

  const [state, action, pending] = useActionState<ActionResult | null, FormData>(
    changePasswordAction,
    null,
  );
  useActionStateToast(state);

  const evalResult = evaluatePassword(password);
  const confirmTouched = confirm.length > 0;
  const passwordsMatch = confirmTouched && password === confirm;
  const confirmMismatch = confirmTouched && password !== confirm;
  const canSubmit = evalResult.valid && passwordsMatch && !pending;

  function handleKeyEvent(e: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(e.getModifierState("CapsLock"));
  }

  return (
    <form action={action} className="space-y-5">
      <div>
        <FieldLabel htmlFor="password" required>
          Nouveau mot de passe
        </FieldLabel>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          disabled={pending}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyUp={handleKeyEvent}
          onKeyDown={handleKeyEvent}
          onBlur={() => setCapsLock(false)}
          placeholder="Minimum 10 caractères"
          invalid={password.length > 0 && !evalResult.valid}
          aria-describedby="password-rules"
        />

        {capsLock ? (
          <p
            className="mt-1.5 text-xs font-medium text-msk-coral"
            role="status"
          >
            Verr. Maj activé
          </p>
        ) : null}

        {/* Barre de force sobre (charte MSK) */}
        {password.length > 0 ? (
          <div className="mt-2.5 flex items-center gap-2">
            <div
              className="grid flex-1 grid-cols-4 gap-1.5"
              aria-hidden
            >
              {Array.from({ length: evalResult.maxScore }).map((_, idx) => {
                const filled = idx < evalResult.score;
                return (
                  <span
                    key={idx}
                    className={cn(
                      "h-1.5 rounded-full transition-colors",
                      !filled
                        ? "bg-msk-ink/10"
                        : evalResult.strength === "strong"
                          ? "bg-msk-blue"
                          : evalResult.strength === "medium"
                            ? "bg-msk-ink/45"
                            : "bg-msk-coral",
                    )}
                  />
                );
              })}
            </div>
            <span
              className={cn(
                "text-xs font-medium",
                evalResult.strength === "strong"
                  ? "text-msk-blue"
                  : evalResult.strength === "medium"
                    ? "text-msk-ink/60"
                    : "text-msk-coral",
              )}
            >
              {STRENGTH_LABEL[evalResult.strength]}
            </span>
          </div>
        ) : null}

        {/* Critères requis */}
        <ul
          id="password-rules"
          aria-live="polite"
          className="mt-2.5 grid grid-cols-1 gap-1 sm:grid-cols-2"
        >
          {evalResult.rules.map((rule) => (
            <li
              key={rule.id}
              className={cn(
                "flex items-center gap-1.5 text-xs transition-colors",
                rule.met ? "font-medium text-msk-blue" : "text-msk-ink/50",
              )}
            >
              {rule.met ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : (
                <Circle className="h-3 w-3 shrink-0 opacity-50" aria-hidden />
              )}
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <FieldLabel htmlFor="confirm" required>
          Confirmer le mot de passe
        </FieldLabel>
        <PasswordInput
          id="confirm"
          name="confirm"
          autoComplete="new-password"
          required
          disabled={pending}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          onKeyUp={handleKeyEvent}
          onKeyDown={handleKeyEvent}
          onBlur={() => setCapsLock(false)}
          placeholder="Ressaisissez le mot de passe"
          invalid={confirmMismatch}
          aria-describedby={confirmTouched ? "confirm-feedback" : undefined}
        />
        {confirmMismatch ? (
          <p
            id="confirm-feedback"
            role="alert"
            className="mt-1.5 text-xs font-medium text-msk-coral"
          >
            Les mots de passe ne correspondent pas.
          </p>
        ) : passwordsMatch ? (
          <p
            id="confirm-feedback"
            className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-msk-blue"
            role="status"
          >
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Les mots de passe correspondent
          </p>
        ) : null}
      </div>

      {state?.error ? (
        <p
          className="rounded-lg border border-msk-coral/30 bg-msk-coral/5 px-3 py-2 text-sm text-msk-coral"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={!canSubmit}>
        {pending ? "Enregistrement…" : "Enregistrer et continuer"}
      </Button>
    </form>
  );
}
