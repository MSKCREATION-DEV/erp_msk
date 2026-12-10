"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FilePlus2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ActionLink } from "@/components/ui/action-link";
import {
  ClientForm,
  type ClientFormInitial,
} from "@/components/commercial/client-form";
import { ClientHardDeleteControl } from "@/components/commercial/client-hard-delete";
import { COM_DOCS_GATED } from "@/lib/commercial/gates";

/**
 * Actions rapides icône-only (Modifier · Supprimer) — placées sous les montants
 * dans le bandeau identité de la fiche client (même canon que fiche prospect).
 */
export function ClientHeroQuickActions({
  clientId,
  clientName,
  canEdit,
  canDelete,
  initial,
}: {
  clientId: string;
  clientName: string;
  canEdit: boolean;
  canDelete?: boolean;
  initial: ClientFormInitial;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);

  if (!canEdit && !canDelete) return null;

  return (
    <>
      <div
        className="flex items-center justify-end gap-1.5"
        aria-label="Actions rapides du dossier"
      >
        {canEdit ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-9 w-9 px-0"
            aria-label="Modifier le client"
            title="Modifier"
            onClick={() => setEditOpen(true)}
          >
            <Pencil className="h-4 w-4" aria-hidden />
          </Button>
        ) : null}
        {canDelete ? (
          <ClientHardDeleteControl
            clientId={clientId}
            entityLabel={clientName}
            iconOnly
          />
        ) : null}
      </div>

      {canEdit ? (
        <Modal
          open={editOpen}
          onOpenChange={setEditOpen}
          title="Modifier le client"
          description="Mettez à jour les coordonnées commerciales."
          size="lg"
        >
          <div className="p-5">
            <ClientForm
              mode="edit"
              clientId={clientId}
              initial={initial}
              embedded
              onCancel={() => setEditOpen(false)}
              onSuccess={() => {
                setEditOpen(false);
                router.refresh();
              }}
            />
          </div>
        </Modal>
      ) : null}
    </>
  );
}

/**
 * Actions métier fiche client — Nouveau devis (si actif et autorisé).
 */
export function ClientDetailActions({
  clientId,
  canCreateQuote,
}: {
  clientId: string;
  canCreateQuote: boolean;
}) {
  const showNewQuote = canCreateQuote && !COM_DOCS_GATED;
  if (!showNewQuote) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ActionLink
        href={`/commercial/devis/nouveau?clientId=${clientId}`}
        icon={FilePlus2}
      >
        Nouveau devis
      </ActionLink>
    </div>
  );
}
