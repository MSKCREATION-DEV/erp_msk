"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PasswordInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  invalid?: boolean;
};

/**
 * Champ mot de passe avec bouton afficher / masquer (Eye / EyeOff).
 * Accessible clavier, conforme charte MSK, ne démonte jamais l’input.
 */
export function PasswordInput({
  className,
  disabled,
  invalid,
  autoCapitalize = "none",
  spellCheck = false,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        disabled={disabled}
        autoCapitalize={autoCapitalize}
        spellCheck={spellCheck}
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={cn(
          "pr-11",
          invalid &&
            "border-msk-coral/60 focus:border-msk-coral focus:ring-msk-coral/20",
          className,
        )}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => setVisible((v) => !v)}
        onMouseDown={(e) => {
          // Conserve le focus dans l’input au clic souris (Tab reste fonctionnel).
          e.preventDefault();
        }}
        aria-label={
          visible ? "Masquer le mot de passe" : "Afficher le mot de passe"
        }
        aria-pressed={visible}
        title={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-msk-ink/45 transition hover:text-msk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-msk-blue/30 disabled:pointer-events-none disabled:opacity-40"
      >
        {visible ? (
          <EyeOff className="h-4 w-4" aria-hidden />
        ) : (
          <Eye className="h-4 w-4" aria-hidden />
        )}
      </button>
    </div>
  );
}
