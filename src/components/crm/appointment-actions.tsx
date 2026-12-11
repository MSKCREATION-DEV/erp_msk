"use client";

import { failAction, reportActionSuccess } from "@/lib/toast/report";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  UserX,
  XCircle,
} from "lucide-react";
import {
  setAppointmentStatusAction,
  updateAppointmentAction,
} from "@/actions/appointments";
import {
  MEETING_TYPE_LABELS,
  MEETING_TYPE_VALUES,
  parseMeetingType,
  type MeetingType,
} from "@/lib/crm/appointment-meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { FieldLabel } from "@/components/ui/field-label";
import { ActionMenu } from "@/components/ui/action-menu";
import { usePendingAction } from "@/hooks/use-pending-action";
import { cn } from "@/lib/utils";

function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export type AppointmentEditInitial = {
  title: string;
  startsAt: string;
  endsAt?: string | null;
  location?: string | null;
  meetingType?: string | null;
  notes?: string | null;
};

export function AppointmentActions({
  appointmentId,
  opportunityId,
  clientId,
  initial,
  className,
  showDetailLink = true,
  showFicheLink = true,
}: {
  appointmentId: string;
  opportunityId?: string | null;
  clientId?: string | null;
  initial?: AppointmentEditInitial;
  className?: string;
  showDetailLink?: boolean;
  showFicheLink?: boolean;
}) {
  const router = useRouter();
  const { pending, run } = usePendingAction();
  const [mode, setMode] = useState<"DONE" | "NO_SHOW" | "CANCELLED" | null>(
    null,
  );
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(initial?.title ?? "");
  const [editMeetingType, setEditMeetingType] = useState<MeetingType | "">(
    parseMeetingType(initial?.meetingType) ?? "",
  );
  const [editStartsAt, setEditStartsAt] = useState(
    toDateTimeLocal(initial?.startsAt),
  );
  const [editEndsAt, setEditEndsAt] = useState(
    toDateTimeLocal(initial?.endsAt),
  );
  const [editLocation, setEditLocation] = useState(initial?.location ?? "");
  const [editNotes, setEditNotes] = useState(initial?.notes ?? "");
  const [editError, setEditError] = useState<string | null>(null);

  function openEdit() {
    setEditTitle(initial?.title ?? "");
    setEditMeetingType(parseMeetingType(initial?.meetingType) ?? "");
    setEditStartsAt(toDateTimeLocal(initial?.startsAt));
    setEditEndsAt(toDateTimeLocal(initial?.endsAt));
    setEditLocation(initial?.location ?? "");
    setEditNotes(initial?.notes ?? "");
    setEditError(null);
    setEditOpen(true);
  }

  function confirmStatus() {
    if (!mode) return;
    setError(null);
    const fd = new FormData();
    fd.set("appointmentId", appointmentId);
    fd.set("status", mode);
    if (note.trim()) fd.set("note", note.trim());
    void run(async () => {
      const res = await setAppointmentStatusAction(fd);
      if (failAction(res, setError, "Échec")) return;
      reportActionSuccess("RDV mis à jour.");
      setMode(null);
      setNote("");
      router.refresh();
    });
  }

  function submitEdit() {
    if (!editTitle.trim()) {
      setEditError("Indiquez un intitulé.");
      return;
    }
    if (!editStartsAt) {
      setEditError("Indiquez la date et l’heure de début.");
      return;
    }
    if (editEndsAt && new Date(editEndsAt) < new Date(editStartsAt)) {
      setEditError("La fin doit être après le début.");
      return;
    }
    setEditError(null);
    const fd = new FormData();
    fd.set("appointmentId", appointmentId);
    fd.set("title", editTitle.trim());
    if (editMeetingType) fd.set("meetingType", editMeetingType);
    fd.set("startsAt", editStartsAt);
    if (editEndsAt) fd.set("endsAt", editEndsAt);
    if (editLocation.trim()) fd.set("location", editLocation.trim());
    if (editNotes.trim()) fd.set("notes", editNotes.trim());
    void run(async () => {
      const res = await updateAppointmentAction(fd);
      if (failAction(res, setEditError, "Échec")) return;
      reportActionSuccess("RDV modifié.");
      setEditOpen(false);
      router.refresh();
    });
  }

  return (
    <div
      className={cn("flex flex-nowrap items-center justify-end gap-2", className)}
      onClick={(e) => e.stopPropagation()}
    >
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() => {
          setMode("DONE");
          setError(null);
        }}
      >
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
        Tenu
      </Button>

      <ActionMenu
        label="Autres actions sur le RDV"
        items={[
          ...(initial
            ? [
                {
                  id: "edit",
                  label: "Modifier / Reporter",
                  icon: <CalendarClock className="h-3.5 w-3.5" aria-hidden />,
                  disabled: pending,
                  onSelect: openEdit,
                },
              ]
            : []),
          {
            id: "no-show",
            label: "Marquer absent",
            icon: <UserX className="h-3.5 w-3.5" aria-hidden />,
            disabled: pending,
            onSelect: () => {
              setMode("NO_SHOW");
              setError(null);
            },
          },
          {
            id: "cancel",
            label: "Annuler le RDV",
            icon: <XCircle className="h-3.5 w-3.5" aria-hidden />,
            tone: "danger",
            disabled: pending,
            onSelect: () => {
              setMode("CANCELLED");
              setError(null);
            },
          },
          ...(showDetailLink
            ? [
                {
                  id: "detail",
                  label: "Fiche RDV",
                  icon: <FileText className="h-3.5 w-3.5" aria-hidden />,
                  disabled: pending,
                  onSelect: () => {
                    router.push(`/crm/rdv/${appointmentId}`);
                  },
                },
              ]
            : []),
          ...(showFicheLink && opportunityId
            ? [
                {
                  id: "fiche-prospect",
                  label: "Ouvrir la fiche prospect",
                  icon: <ExternalLink className="h-3.5 w-3.5" aria-hidden />,
                  disabled: pending,
                  onSelect: () => {
                    router.push(`/crm/prospects/${opportunityId}`);
                  },
                },
              ]
            : []),
          ...(showFicheLink && clientId
            ? [
                {
                  id: "fiche-client",
                  label: "Ouvrir la fiche client",
                  icon: <ExternalLink className="h-3.5 w-3.5" aria-hidden />,
                  disabled: pending,
                  onSelect: () => {
                    router.push(`/commercial/clients/${clientId}`);
                  },
                },
              ]
            : []),
        ]}
      />

      <Modal
        open={mode != null}
        onOpenChange={(o) => {
          if (!o) setMode(null);
        }}
        title={
          mode === "DONE"
            ? "Marquer le RDV comme tenu"
            : mode === "NO_SHOW"
              ? "Marquer comme absent"
              : "Annuler le RDV"
        }
        size="md"
      >
        <div className="space-y-4 p-5">
          <div>
            <FieldLabel htmlFor={`appt-note-${appointmentId}`}>
              {mode === "DONE"
                ? "Compte rendu (optionnel)"
                : "Motif / note (optionnel)"}
            </FieldLabel>
            <Textarea
              id={`appt-note-${appointmentId}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={pending}
              rows={3}
              placeholder={
                mode === "DONE"
                  ? "Points clés, décisions, prochaine étape…"
                  : "Raison de l’absence ou de l’annulation…"
              }
            />
          </div>
          {error ? (
            <p className="text-sm text-msk-coral" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setMode(null)}
            >
              Fermer
            </Button>
            <Button
              type="button"
              variant={mode === "DONE" ? "primary" : "danger"}
              disabled={pending}
              aria-busy={pending || undefined}
              onClick={confirmStatus}
            >
              {pending
                ? "…"
                : mode === "DONE"
                  ? "Confirmer"
                  : mode === "NO_SHOW"
                    ? "Confirmer l’absence"
                    : "Confirmer l’annulation"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Modifier / Reporter le RDV"
        size="md"
      >
        <div className="space-y-4 p-5">
          <div>
            <FieldLabel htmlFor={`appt-edit-title-${appointmentId}`} required>
              Intitulé
            </FieldLabel>
            <Input
              id={`appt-edit-title-${appointmentId}`}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              disabled={pending}
              placeholder="Ex. Démo pack réseaux sociaux"
            />
          </div>
          <div>
            <FieldLabel>Type de RDV</FieldLabel>
            <div className="mt-1 flex flex-wrap gap-2">
              {MEETING_TYPE_VALUES.map((t) => {
                const active = editMeetingType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      setEditMeetingType(active ? "" : t)
                    }
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-sm font-medium transition",
                      active
                        ? "border-msk-blue bg-msk-blue text-white"
                        : "border-msk-ink/15 bg-white text-msk-ink/70 hover:bg-msk-chalk/60",
                    )}
                  >
                    {MEETING_TYPE_LABELS[t]}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel
                htmlFor={`appt-edit-start-${appointmentId}`}
                required
              >
                Début
              </FieldLabel>
              <Input
                id={`appt-edit-start-${appointmentId}`}
                type="datetime-local"
                value={editStartsAt}
                onChange={(e) => setEditStartsAt(e.target.value)}
                disabled={pending}
              />
            </div>
            <div>
              <FieldLabel htmlFor={`appt-edit-end-${appointmentId}`}>
                Fin
              </FieldLabel>
              <Input
                id={`appt-edit-end-${appointmentId}`}
                type="datetime-local"
                value={editEndsAt}
                onChange={(e) => setEditEndsAt(e.target.value)}
                disabled={pending}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor={`appt-edit-loc-${appointmentId}`}>
              Lieu / lien visio
            </FieldLabel>
            <Input
              id={`appt-edit-loc-${appointmentId}`}
              value={editLocation}
              onChange={(e) => setEditLocation(e.target.value)}
              disabled={pending}
              placeholder="Ex. Bureau MSK / Google Meet"
            />
          </div>
          <div>
            <FieldLabel htmlFor={`appt-edit-notes-${appointmentId}`}>
              Notes
            </FieldLabel>
            <Textarea
              id={`appt-edit-notes-${appointmentId}`}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              disabled={pending}
              rows={3}
              placeholder="Objectif du RDV, participants…"
            />
          </div>
          {editError ? (
            <p className="text-sm text-msk-coral" role="alert">
              {editError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setEditOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="button"
              disabled={pending}
              aria-busy={pending || undefined}
              onClick={submitEdit}
            >
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
