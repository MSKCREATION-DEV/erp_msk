"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CrmPipelineStage } from "@/generated/prisma/client";
import { GitBranch, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ActionLink } from "@/components/ui/action-link";
import type { QuotePrefillLine } from "@/components/commercial/quote-form";
import { canTransformProspectToClient } from "@/lib/crm/guide-rules";
import { STAGE_LABELS } from "@/lib/crm/labels";

type OfferOpt = {
  id: string;
  name: string;
  sku: string;
  priceXof: number | null;
  floorPriceXof: number | null;
};

type ClientOpt = {
  id: string;
  name: string;
  includeTravelDefault: boolean;
};

/**
 * CTA commercial sur fiche prospect :
 * - si devis gelés (Direction) → Transformer en client / Voir le client
 * - sinon → Transformer en client + Créer un devis (page `/commercial/devis/nouveau`)
 */
export function ProspectQuoteCta({
  opportunityId,
  stage,
  existingQuoteId,
  existingClientId,
  canCreateQuote,
  canManageClients,
  canOpenStage,
  onOpenStage,
  secondaryConvert = false,
}: {
  opportunityId: string;
  stage: CrmPipelineStage;
  existingQuoteId?: string | null;
  existingClientId?: string | null;
  canCreateQuote: boolean;
  canManageClients: boolean;
  canOpenStage?: boolean;
  onOpenStage?: () => void;
  /** Garde un seul CTA primaire bleu quand « Enregistrer une action » est présent. */
  secondaryConvert?: boolean;
  /** Conservés pour compat appelants — préremplissage via page `/nouveau`. */
  clients?: ClientOpt[];
  offers?: OfferOpt[];
  initialLines?: QuotePrefillLine[];
  defaultObject?: string;
}) {
  // Retrait temporaire de « Créer un devis » (dépôt manuel via compartiment Offres & Devis).
  void existingQuoteId;
  void canCreateQuote;

  return (
    <ProspectConvertCta
      opportunityId={opportunityId}
      stage={stage}
      existingClientId={existingClientId}
      canManageClients={canManageClients}
      canOpenStage={canOpenStage}
      onOpenStage={onOpenStage}
      secondary={secondaryConvert}
    />
  );
}

function ProspectConvertCta({
  opportunityId,
  stage,
  existingClientId,
  canManageClients,
  canOpenStage,
  onOpenStage,
  variant = "standalone",
  secondary = false,
}: {
  opportunityId: string;
  stage: CrmPipelineStage;
  existingClientId?: string | null;
  canManageClients: boolean;
  canOpenStage?: boolean;
  onOpenStage?: () => void;
  variant?: "standalone" | "inline";
  secondary?: boolean;
}) {
  const router = useRouter();
  const [blockedOpen, setBlockedOpen] = useState(false);

  const canConvert = canTransformProspectToClient(stage);

  if (existingClientId) {
    const link = (
      <ActionLink
        href={`/commercial/clients/${existingClientId}`}
        icon={UserCheck}
        variant="secondary"
      >
        Voir le client
      </ActionLink>
    );
    return variant === "inline" ? link : <>{link}</>;
  }

  if (!canManageClients) return null;

  const button = (
    <>
      <Button
        type="button"
        variant={secondary ? "secondary" : "primary"}
        size="sm"
        onClick={() => {
          if (!canConvert) {
            setBlockedOpen(true);
            return;
          }
          router.push(
            `/commercial/clients/nouveau?opportunityId=${opportunityId}`,
          );
        }}
      >
        <UserCheck className="h-4 w-4" aria-hidden />
        Transformer en client
      </Button>

      <Modal
        open={blockedOpen}
        onOpenChange={setBlockedOpen}
        title="Prospect déjà clos"
        description="Un prospect Perdu ne peut pas être transformé en client."
        size="md"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setBlockedOpen(false)}
            >
              Fermer
            </Button>
            {canOpenStage && onOpenStage ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setBlockedOpen(false);
                  onOpenStage();
                }}
              >
                <GitBranch className="h-4 w-4" aria-hidden />
                Changer le statut
              </Button>
            ) : null}
          </div>
        }
      >
        <div className="space-y-3 p-5 text-sm text-msk-ink/75">
          <p>
            Statut actuel :{" "}
            <span className="font-semibold text-msk-ink">
              {STAGE_LABELS[stage]}
            </span>
            .
          </p>
          <p>
            Rouvrez le dossier (hors Perdu) si vous devez créer la fiche
            client, ou créez un nouveau prospect si c’est un autre contact.
          </p>
        </div>
      </Modal>
    </>
  );

  return variant === "inline" ? button : <>{button}</>;
}
