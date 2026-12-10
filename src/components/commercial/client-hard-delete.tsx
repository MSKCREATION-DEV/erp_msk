"use client";

import { useCallback } from "react";
import {
  deleteClientHardAction,
  previewClientHardDeleteAction,
} from "@/actions/commercial";
import { HardDeleteConfirmControl } from "@/components/crm/hard-delete-confirm";

export function ClientHardDeleteControl({
  clientId,
  entityLabel,
  compact = false,
  iconOnly = false,
  className,
}: {
  clientId: string;
  entityLabel: string;
  compact?: boolean;
  iconOnly?: boolean;
  className?: string;
}) {
  const preview = useCallback(
    () => previewClientHardDeleteAction(clientId),
    [clientId],
  );

  const onConfirm = useCallback(async () => {
    const fd = new FormData();
    fd.set("clientId", clientId);
    return deleteClientHardAction(fd);
  }, [clientId]);

  return (
    <HardDeleteConfirmControl
      entityLabel={entityLabel}
      preview={preview}
      onConfirm={onConfirm}
      compact={compact}
      iconOnly={iconOnly}
      triggerLabel="Supprimer"
      className={className}
    />
  );
}
