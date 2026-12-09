"use client";

import { useActionState, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { loginAction, type ActionResult } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/ui/field-label";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { useActionStateToast } from "@/hooks/use-action-state-toast";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [capsLock, setCapsLock] = useState(false);

  const [state, action, pending] = useActionState<ActionResult | null, FormData>(
    loginAction,
    null,
  );
  useActionStateToast(state);

  function handleKeyEvent(e: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(e.getModifierState("CapsLock"));
  }

  return (
    <form action={action} className="space-y-5">
      <div>
        <FieldLabel htmlFor="email" required>
          E-mail professionnel
        </FieldLabel>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          disabled={pending}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="prenom@mskcreation.net"
        />
      </div>

      <div>
        <FieldLabel htmlFor="password" required>
          Mot de passe
        </FieldLabel>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          required
          disabled={pending}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyUp={handleKeyEvent}
          onKeyDown={handleKeyEvent}
          onBlur={() => setCapsLock(false)}
          placeholder="Saisissez votre mot de passe"
          aria-describedby={capsLock ? "login-capslock-hint" : undefined}
        />
        {capsLock ? (
          <p
            id="login-capslock-hint"
            className="mt-1.5 text-xs font-medium text-msk-coral"
            role="status"
          >
            Verr. Maj activé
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

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Connexion…" : "Se connecter"}
      </Button>

      <p className="text-center text-sm text-msk-ink/55">
        Mot de passe oublié ?{" "}
        <Link
          prefetch={false}
          href="/demande-reset"
          className="cursor-pointer font-medium text-msk-blue hover:underline"
        >
          Réinitialiser mon mot de passe
        </Link>
      </p>
    </form>
  );
}
