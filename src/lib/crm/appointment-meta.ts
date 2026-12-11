import type { CrmAppointmentStatus } from "@/generated/prisma/client";

export const MEETING_TYPE_VALUES = ["IN_PERSON", "VIDEO", "PHONE"] as const;
export type MeetingType = (typeof MEETING_TYPE_VALUES)[number];

export const MEETING_TYPE_LABELS: Record<MeetingType, string> = {
  IN_PERSON: "Présentiel",
  VIDEO: "Visio",
  PHONE: "Téléphone",
};

export function parseMeetingType(raw: string | null | undefined): MeetingType | null {
  if (!raw) return null;
  if (raw === "IN_PERSON" || raw === "VIDEO" || raw === "PHONE") return raw;
  return null;
}

export function meetingTypeLabel(raw: string | null | undefined): string | null {
  const t = parseMeetingType(raw);
  return t ? MEETING_TYPE_LABELS[t] : null;
}

export const APPOINTMENT_STATUS_LABELS: Record<CrmAppointmentStatus, string> = {
  SCHEDULED: "Planifié",
  DONE: "Tenu",
  NO_SHOW: "Absent",
  CANCELLED: "Annulé",
};

export function appointmentStatusTone(
  status: CrmAppointmentStatus,
  isOverdue = false,
): "blue" | "success" | "coral" | "muted" {
  if (status === "DONE") return "success";
  if (status === "NO_SHOW") return "coral";
  if (status === "CANCELLED") return "muted";
  return isOverdue ? "coral" : "blue";
}
