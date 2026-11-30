"use client";

import { useActionState, useState } from "react";
import {
  recordSvExpensePayment,
  type SvExpenseActionState,
} from "@/actions/suivi/expenses";
import { FieldLabel } from "@/components/ui/field-label";
import { Button } from "@/components/ui/button";
import { SvPaymentModeField } from "@/components/suivi/payment-mode-field";
import { SvExpensePaymentReceiptPicker } from "@/components/suivi/expense-payment-receipt-picker";
import { useActionStateToast } from "@/hooks/use-action-state-toast";
import { formatSvXof } from "@/lib/suivi/labels";
import {
  SV_PAYMENT_MODE_OTHER,
  type SvPaymentMode,
} from "@/lib/suivi/payment-modes";

export function SvExpensePaymentForm({
  invoiceId,
  reste,
  forceOpen = false,
  onClose,
}: {
  invoiceId: string;
  reste: number;
  /** Contrôlé par la barre d’actions fiche (pas de bouton interne). */
  forceOpen?: boolean;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(forceOpen);
  const [state, formAction, pending] = useActionState<
    SvExpenseActionState,
    FormData
  >(recordSvExpensePayment, null);
  useActionStateToast(state);
  const [paymentMode, setPaymentMode] = useState<SvPaymentMode>("Espèces");
  const [paymentModeOther, setPaymentModeOther] = useState("");

  if (reste <= 0) return null;

  const visible = forceOpen || open;

  if (!visible) {
    return (
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        Enregistrer un paiement
      </Button>
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  function close() {
    if (onClose) onClose();
    else setOpen(false);
  }

  return (
    <form
      action={formAction}
      encType="multipart/form-data"
      className="space-y-4 border-t border-msk-ink/6 pt-4"
    >
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <input type="hidden" name="mirrorMovement" value="1" />

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-msk-ink">Nouveau paiement</p>
          <p className="mt-0.5 text-xs text-msk-ink/55">
            Une sortie de trésorerie liée sera créée automatiquement.
          </p>
        </div>
        <p className="text-sm tabular-nums text-msk-ink/70">
          Reste{" "}
          <span className="font-semibold text-msk-ink">
            {formatSvXof(reste)}
          </span>
        </p>
      </div>

      {state && !state.ok ? (
        <p
          className="rounded-lg border border-msk-coral/30 bg-msk-coral/5 px-3 py-2 text-sm text-msk-coral"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="sv-expense-pay-amount" required>
            Montant
          </FieldLabel>
          <input
            id="sv-expense-pay-amount"
            name="amount"
            type="number"
            min={1}
            max={reste}
            required
            defaultValue={reste}
            className="mt-1.5 w-full rounded-lg border border-msk-ink/15 px-3 py-2 text-sm tabular-nums"
            disabled={pending}
          />
        </div>
        <div>
          <FieldLabel htmlFor="sv-expense-pay-date" required>
            Date
          </FieldLabel>
          <input
            id="sv-expense-pay-date"
            name="paidAt"
            type="date"
            required
            defaultValue={today}
            className="mt-1.5 w-full rounded-lg border border-msk-ink/15 px-3 py-2 text-sm"
            disabled={pending}
          />
        </div>
      </div>

      <SvPaymentModeField
        name="method"
        otherName="methodOther"
        value={paymentMode}
        onChange={(v) => {
          setPaymentMode(v);
          if (v !== SV_PAYMENT_MODE_OTHER) setPaymentModeOther("");
        }}
        otherDetail={paymentModeOther}
        onOtherDetailChange={setPaymentModeOther}
        disabled={pending}
        columns={3}
      />

      <div>
        <FieldLabel htmlFor="sv-expense-pay-ref">
          Réf. externe (optionnel)
        </FieldLabel>
        <input
          id="sv-expense-pay-ref"
          name="reference"
          placeholder="N° reçu, transaction…"
          className="mt-1.5 w-full rounded-lg border border-msk-ink/15 px-3 py-2 text-sm"
          disabled={pending}
        />
      </div>

      <SvExpensePaymentReceiptPicker disabled={pending} />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Confirmer le paiement"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={close}
        >
          Fermer
        </Button>
      </div>
    </form>
  );
}
