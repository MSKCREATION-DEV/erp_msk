"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, FileText, Plus, Upload, X } from "lucide-react";
import { uploadProspectDocAction } from "@/actions/crm-prospect-docs";
import type {
  ProspectDocItem,
  ProspectDocKind,
} from "@/lib/crm/ged-prospect";
import { Surface } from "@/components/ui/surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, FieldHint, FieldLabel } from "@/components/ui/field-label";
import {
  GedPreviewModal,
  type PreviewDoc,
} from "@/components/ged/ged-preview-modal";
import { usePendingAction } from "@/hooks/use-pending-action";
import { failAction, reportActionSuccess } from "@/lib/toast/report";
import { formatSize } from "@/lib/ged/format";
import { cn } from "@/lib/utils";

const ACCEPT_ATTR =
  ".pdf,.doc,.docx,.xlsx,.png,.jpg,.jpeg,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/*";

const COMPARTMENT_META: Record<
  ProspectDocKind,
  {
    title: string;
    emptyLabel: string;
    emptyHint: string;
    targetStageLabel: string;
    modalTitle: string;
    modalDesc: string;
    submitLabel: string;
  }
> = {
  OFFRE: {
    title: "Offre",
    emptyLabel: "Déposer l’offre",
    emptyHint: "Passe automatiquement le statut en « En discussion ».",
    targetStageLabel: "En discussion",
    modalTitle: "Déposer une offre",
    modalDesc:
      "Le fichier est classé en GED et fait passer le prospect en « En discussion » (sauf s’il est déjà plus avancé).",
    submitLabel: "Déposer l’offre",
  },
  DEVIS: {
    title: "Devis",
    emptyLabel: "Déposer le devis",
    emptyHint: "Passe automatiquement le statut en « Devis envoyé ».",
    targetStageLabel: "Devis envoyé",
    modalTitle: "Déposer un devis",
    modalDesc:
      "Le fichier est classé en GED et fait passer le prospect en « Devis envoyé » (sauf s’il est déjà Client).",
    submitLabel: "Déposer le devis",
  },
};

export function ProspectDocsCard({
  opportunityId,
  offres,
  devis,
  canMutate,
  legacyQuotes,
}: {
  opportunityId: string;
  offres: ProspectDocItem[];
  devis: ProspectDocItem[];
  canMutate: boolean;
  legacyQuotes?: React.ReactNode;
}) {
  const router = useRouter();
  const { pending, run } = usePendingAction();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [activeKind, setActiveKind] = useState<ProspectDocKind>("OFFRE");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewDoc | null>(null);

  const meta = COMPARTMENT_META[activeKind];

  function openUpload(kind: ProspectDocKind) {
    setActiveKind(kind);
    setSelectedFile(null);
    setNote("");
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setUploadOpen(true);
  }

  function clearFile() {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!selectedFile) {
      setError("Sélectionnez un fichier avant de valider.");
      return;
    }

    const fd = new FormData();
    fd.set("opportunityId", opportunityId);
    fd.set("kind", activeKind);
    fd.set("file", selectedFile);
    if (note.trim()) fd.set("note", note.trim());

    void run(async () => {
      const res = await uploadProspectDocAction(fd);
      if (failAction(res, setError, "Échec de l’envoi")) return;
      reportActionSuccess(res.message ?? "Document déposé.");
      setUploadOpen(false);
      clearFile();
      setNote("");
      router.refresh();
    });
  }

  return (
    <Surface className="p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight text-msk-ink">
          Offres &amp; devis
        </h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Compartment
          kind="OFFRE"
          docs={offres}
          canMutate={canMutate}
          onAdd={() => openUpload("OFFRE")}
          onPreview={(doc) => setPreviewDoc(doc)}
        />
        <Compartment
          kind="DEVIS"
          docs={devis}
          canMutate={canMutate}
          onAdd={() => openUpload("DEVIS")}
          onPreview={(doc) => setPreviewDoc(doc)}
        />
      </div>

      {legacyQuotes ? (
        <div className="mt-5 border-t border-msk-ink/6 pt-4">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-msk-ink/40">
            Historique devis commerciaux
          </p>
          {legacyQuotes}
        </div>
      ) : null}

      <Modal
        open={uploadOpen}
        onOpenChange={(v) => {
          if (!pending) setUploadOpen(v);
        }}
        title={meta.modalTitle}
        description={meta.modalDesc}
        size="md"
      >
        <form
          onSubmit={onSubmit}
          className="space-y-4 p-5"
          aria-busy={pending || undefined}
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-msk-blue/15 bg-msk-blue/4 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-msk-ink/75">
              Compartiment :{" "}
              <span className="font-semibold text-msk-ink">{meta.title}</span>
            </span>
            <Badge tone="blue">Statut cible : {meta.targetStageLabel}</Badge>
          </div>

          <div>
            <FieldLabel htmlFor="prospect-doc-file-input" required>
              Fichier (PDF, Word, Excel ou image)
            </FieldLabel>

            {/* Input file toujours monté, jamais disabled (règle react-removechild-dom) */}
            <input
              ref={fileInputRef}
              key="prospect-doc-file"
              id="prospect-doc-file-input"
              type="file"
              accept={ACCEPT_ATTR}
              className="sr-only"
              onChange={(e) => {
                if (pending) return;
                const f = e.target.files?.[0] ?? null;
                setSelectedFile(f);
                setError(null);
              }}
            />

            <div
              className={cn(
                "mt-1.5",
                selectedFile ? "hidden" : "block",
              )}
              aria-hidden={Boolean(selectedFile)}
            >
              <button
                type="button"
                disabled={pending}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-msk-ink/15 bg-msk-chalk/40 px-4 py-6 text-center transition hover:border-msk-blue/50 hover:bg-msk-blue/4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-msk-blue/30"
              >
                <span className="flex size-9 items-center justify-center rounded-lg bg-white text-msk-blue shadow-sm ring-1 ring-msk-ink/6">
                  <Upload className="size-4" aria-hidden />
                </span>
                <span className="text-sm font-medium text-msk-ink">
                  Choisir un fichier
                </span>
                <span className="text-xs text-msk-ink/45">
                  PDF, DOCX, DOC, XLSX, PNG, JPG — max. 20 Mo
                </span>
              </button>
            </div>

            <div
              className={cn(
                "mt-1.5 flex items-center justify-between gap-3 rounded-xl border border-msk-blue/25 bg-msk-blue/4 px-3.5 py-3",
                !selectedFile && "hidden",
              )}
              aria-hidden={!selectedFile}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText
                  className="size-4 shrink-0 text-msk-blue"
                  aria-hidden
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-msk-ink">
                    {selectedFile?.name ?? ""}
                  </p>
                  <p className="text-xs text-msk-ink/50">
                    {selectedFile ? formatSize(selectedFile.size) : ""}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={clearFile}
                aria-label="Retirer le fichier"
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="prospect-doc-note">
              Note (optionnelle)
            </FieldLabel>
            <Textarea
              id="prospect-doc-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={pending}
              rows={2}
              placeholder="Ex. Offre pack réseaux sociaux v1 envoyée par WhatsApp"
              className="mt-1 min-h-16"
            />
            <FieldHint>Visible dans l’historique du prospect.</FieldHint>
          </div>

          <FieldError>{error}</FieldError>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() => setUploadOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? "Envoi…" : meta.submitLabel}
            </Button>
          </div>
        </form>
      </Modal>

      <GedPreviewModal
        doc={previewDoc}
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
      />
    </Surface>
  );
}

function Compartment({
  kind,
  docs,
  canMutate,
  onAdd,
  onPreview,
}: {
  kind: ProspectDocKind;
  docs: ProspectDocItem[];
  canMutate: boolean;
  onAdd: () => void;
  onPreview: (doc: PreviewDoc) => void;
}) {
  const meta = COMPARTMENT_META[kind];

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-msk-ink/70">
            {meta.title}
          </span>
          <Badge tone="blue">{meta.targetStageLabel}</Badge>
        </div>
        {canMutate && docs.length > 0 ? (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-msk-blue transition hover:bg-msk-blue/6"
          >
            <Plus className="size-3.5" aria-hidden />
            Ajouter
          </button>
        ) : null}
      </div>

      {docs.length === 0 ? (
        canMutate ? (
          <button
            type="button"
            onClick={onAdd}
            className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-msk-ink/15 px-4 py-5 text-center transition hover:border-msk-blue/50 hover:bg-msk-blue/4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-msk-blue/30"
          >
            <FileText className="size-5 text-msk-ink/35" aria-hidden />
            <span className="text-sm font-medium text-msk-ink">
              {meta.emptyLabel}
            </span>
            <span className="text-xs text-msk-ink/45">{meta.emptyHint}</span>
          </button>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-msk-ink/12 px-4 py-5 text-center">
            <FileText className="size-4 text-msk-ink/25" aria-hidden />
            <span className="text-xs text-msk-ink/45">
              Aucun document déposé
            </span>
          </div>
        )
      ) : (
        <ul className="divide-y divide-msk-ink/6 rounded-xl border border-msk-ink/8">
          {docs.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-2 px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText
                  className="size-4 shrink-0 text-msk-blue"
                  aria-hidden
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-msk-ink">
                    {doc.originalName}
                  </p>
                  <p className="text-[11px] text-msk-ink/45">
                    {new Date(doc.createdAt).toLocaleDateString("fr-FR")} ·{" "}
                    {formatSize(doc.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onPreview({
                    id: doc.id,
                    originalName: doc.originalName,
                    mime: doc.mime,
                    size: doc.size,
                  })
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-msk-blue transition hover:bg-msk-blue/6"
                title="Aperçu / Télécharger"
              >
                <Eye className="size-3.5" aria-hidden />
                Ouvrir
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
