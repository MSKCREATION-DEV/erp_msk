"use client";

import { useState } from "react";
import { Paperclip } from "lucide-react";
import { attachSvExpensePaymentReceipt } from "@/actions/suivi/expenses";
import { AbsenceJustificatifPicker } from "@/components/suivi/absence-justificatif-picker";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { usePendingAction } from "@/hooks/use-pending-action";

/**
 * Ajoute un reçu GED à un paiement déjà enregistré (sans pièce).
 * Pattern absences : choisir ≠ envoyer ; confirm explicite.
 */
export function SvExpensePaymentReceiptModal({
  paymentId,
  amountLabel,
}: {
  paymentId: string;
  /** Ex. « 85 149 F · 30/11/2026 » pour le titre. */
  amountLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const { run, pending } = usePendingAction();
  const [draft, setDraft] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setDraft(null);
    setError(null);
  }

  function handleOpenChange(next: boolean) {
    if (pending) return;
    if (!next) reset();
    setOpen(next);
  }

  function confirmAttach() {
    if (!draft || pending) return;
    setError(null);
    void run(async () => {
      const fd = new FormData();
      fd.set("file", draft);
      const res = await attachSvExpensePaymentReceipt(paymentId, fd);
      if (res && !res.ok) {
        setError(res.error);
        throw new Error(res.error);
      }
      reset();
      setOpen(false);
    });
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() => setOpen(true)}
      >
        <Paperclip className="size-3.5" aria-hidden />
        Ajouter le reçu
      </Button>
      <Modal
        open={open}
        onOpenChange={handleOpenChange}
        title="Reçu de paiement"
        description={
          amountLabel
            ? `Classer le scan / PDF pour ${amountLabel}. Lié à ce paiement et à la charge.`
            : "Classer le scan / PDF. Lié à ce paiement et à la charge."
        }
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => handleOpenChange(false)}
            >
              Annuler
            </Button>
            <Button
              type="button"
              disabled={pending || !draft}
              onClick={confirmAttach}
            >
              {pending ? "Enregistrement…" : "Confirmer le classement GED"}
            </Button>
          </>
        }
      >
        <div key="expense-receipt-modal-body" className="space-y-4 p-5">
          <AbsenceJustificatifPicker
            confirmedFile={null}
            onConfirmedChange={() => {}}
            deferConfirm
            disabled={pending}
            onDraftReadyChange={setDraft}
            label="Reçu / preuve"
            hint="PDF ou image — max 8 Mo. Rien n’est envoyé tant que vous n’avez pas confirmé."
          />
          {error ? (
            <p
              className="rounded-lg border border-msk-coral/30 bg-msk-coral/5 px-3 py-2 text-sm text-msk-coral"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
