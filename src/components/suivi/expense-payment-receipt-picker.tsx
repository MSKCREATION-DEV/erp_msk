"use client";

import { useId, useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/ui/field-label";
import { cn } from "@/lib/utils";

export const SV_PAYMENT_RECEIPT_ACCEPT =
  "application/pdf,image/jpeg,image/png,image/webp";

export const SV_PAYMENT_RECEIPT_MAX_BYTES = 12 * 1024 * 1024;

const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function typeLabel(mime: string): string {
  if (mime === "application/pdf") return "PDF";
  if (mime === "image/jpeg") return "JPEG";
  if (mime === "image/png") return "PNG";
  if (mime === "image/webp") return "WebP";
  return mime || "Fichier";
}

export function validatePaymentReceiptFile(file: File): string | null {
  if (file.size <= 0) return "Fichier vide.";
  if (file.size > SV_PAYMENT_RECEIPT_MAX_BYTES) {
    return "Reçu trop volumineux (max 12 Mo).";
  }
  const mime = file.type || "application/octet-stream";
  if (!ALLOWED_MIME.has(mime)) {
    return "Type non autorisé (PDF, JPEG, PNG ou WebP).";
  }
  return null;
}

/**
 * Dropzone reçu de paiement — le fichier reste dans l’`<input name>` pour
 * FormData natif (pas de double confirmation : le submit paiement suffit).
 *
 * DOM : input file toujours monté, jamais `disabled` (removeChild / autofill).
 */
export function SvExpensePaymentReceiptPicker({
  name = "receipt",
  disabled = false,
  required = false,
  label = "Reçu / preuve de paiement",
  hint = "PDF ou photo du reçu (Orange Money, ticket, virement…) — classé en GED sur ce paiement et sur la charge.",
}: {
  name?: string;
  disabled?: boolean;
  required?: boolean;
  label?: string;
  hint?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const [fileMeta, setFileMeta] = useState<{
    name: string;
    size: number;
    type: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  function clearInput() {
    if (inputRef.current) inputRef.current.value = "";
  }

  function applyFile(file: File | null) {
    if (disabledRef.current) return;
    setError(null);
    if (!file) {
      setFileMeta(null);
      clearInput();
      return;
    }
    const err = validatePaymentReceiptFile(file);
    if (err) {
      setError(err);
      setFileMeta(null);
      clearInput();
      return;
    }
    setFileMeta({ name: file.name, size: file.size, type: file.type });
  }

  const hasFile = Boolean(fileMeta);

  return (
    <div className="space-y-2">
      <FieldLabel htmlFor={inputId} required={required}>
        {label}
      </FieldLabel>

      <input
        key="sv-expense-payment-receipt"
        ref={inputRef}
        id={inputId}
        name={name}
        type="file"
        accept={SV_PAYMENT_RECEIPT_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          applyFile(e.target.files?.[0] ?? null);
        }}
      />

      {/* Dropzone : cacher, ne pas démonter. */}
      <div
        key="sv-expense-receipt-dropzone"
        role="button"
        tabIndex={!hasFile && !disabled ? 0 : -1}
        hidden={hasFile}
        aria-hidden={hasFile}
        aria-controls={inputId}
        aria-label="Déposer le reçu ou parcourir"
        onKeyDown={(e) => {
          if (hasFile || disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onClick={() => {
          if (!hasFile && !disabled) inputRef.current?.click();
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!hasFile && !disabled) setDragOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!hasFile && !disabled) setDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
          if (hasFile || disabled) return;
          const f = e.dataTransfer.files?.[0] ?? null;
          if (!f || !inputRef.current) return;
          const dt = new DataTransfer();
          dt.items.add(f);
          inputRef.current.files = dt.files;
          applyFile(f);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition",
          hasFile && "hidden",
          dragOver
            ? "border-msk-blue bg-msk-blue/5"
            : "border-msk-ink/15 bg-white hover:border-msk-blue/40 hover:bg-msk-blue/4",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-msk-blue/10 text-msk-blue">
          <Upload className="size-4" aria-hidden />
        </span>
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-msk-ink">
            Déposer le reçu
          </p>
          <p className="text-xs text-msk-ink/45">{hint}</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || hasFile}
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
        >
          Parcourir
        </Button>
      </div>

      {/* Aperçu : toujours monté, caché si vide. */}
      <div
        key="sv-expense-receipt-preview"
        hidden={!hasFile}
        aria-hidden={!hasFile}
        className={cn(
          "flex items-start gap-3 rounded-xl border border-msk-blue/20 bg-msk-blue/5 px-3 py-3",
          !hasFile && "hidden",
        )}
      >
        <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg bg-msk-blue/10 text-msk-blue">
          <FileText className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-msk-ink">
            {fileMeta?.name ?? "—"}
          </p>
          <p className="mt-0.5 text-xs text-msk-ink/45">
            {fileMeta
              ? `${formatSize(fileMeta.size)} · ${typeLabel(fileMeta.type)} · lié au paiement`
              : null}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled || !hasFile}
          aria-label="Retirer le reçu"
          className="shrink-0 px-2 text-msk-ink/50 hover:text-msk-coral"
          onClick={() => applyFile(null)}
        >
          <X className="size-4" aria-hidden />
        </Button>
      </div>

      <p
        key="sv-expense-receipt-error"
        hidden={!error}
        aria-hidden={!error}
        role={error ? "alert" : undefined}
        className={cn(
          "rounded-lg border border-msk-coral/30 bg-msk-coral/5 px-3 py-2 text-sm text-msk-coral",
          !error && "hidden",
        )}
      >
        {error ?? ""}
      </p>
    </div>
  );
}
