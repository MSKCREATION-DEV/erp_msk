"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import { prisma } from "@/lib/prisma";
import { deriveInvoiceStatus, invoiceReste } from "@/lib/suivi/balances";
import {
  countsTowardBalanceForDate,
  getSvAccountByKind,
  inferAccountKindFromPaymentMethod,
} from "@/lib/suivi/accounts";
import { SV_COUNTRY_DEFAULT } from "@/lib/suivi/country";
import {
  SV_GED_ENTITY,
  uploadSvExpenseBytes,
  uploadSvExpensePaymentReceiptBytes,
} from "@/lib/suivi/ged";
import {
  parseExpenseDocument,
  type ExpenseOcrFields,
} from "@/lib/suivi/expense-ocr";
import { redirectWithFlash } from "@/lib/toast/flash";
import type { SvExpenseCategory } from "@/generated/prisma/client";

export type SvExpenseActionState = { ok: false; error: string } | null;

export type SvExpenseOcrState =
  | {
      ok: true;
      fields: ExpenseOcrFields;
      detected: string;
      source: string;
      confidence: string;
      warnings: string[];
    }
  | { ok: false; error: string };

const CATEGORIES = [
  "ORANGE_INTERNET",
  "EDM_ELECTRICITE",
  "LOYER",
  "AUTRE",
] as const;

const createSchema = z.object({
  category: z.enum(CATEGORIES),
  vendorName: z.string().trim().min(1).max(200),
  vendorRef: z.string().trim().max(200).optional().or(z.literal("")),
  number: z.string().trim().max(80).optional().or(z.literal("")),
  issuedAt: z.string().min(1),
  dueAt: z.string().optional().or(z.literal("")),
  periodStart: z.string().optional().or(z.literal("")),
  periodEnd: z.string().optional().or(z.literal("")),
  periodLabel: z.string().trim().max(120).optional().or(z.literal("")),
  totalHt: z.coerce.number().int().nonnegative(),
  totalVat: z.coerce.number().int().nonnegative(),
  totalTtc: z.coerce.number().int().positive(),
  object: z.string().trim().max(500).optional().or(z.literal("")),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
});

const paymentSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.coerce.number().int().positive(),
  paidAt: z.string().min(1),
  method: z.string().trim().max(80).optional().or(z.literal("")),
  reference: z.string().trim().max(120).optional().or(z.literal("")),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
  mirrorMovement: z.enum(["0", "1"]).default("1"),
});

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function movementCategoryFor(category: SvExpenseCategory): string {
  switch (category) {
    case "ORANGE_INTERNET":
      return "Téléphone / Internet";
    case "EDM_ELECTRICITE":
      return "Électricité / EDM";
    case "LOYER":
      return "Loyer";
    default:
      return "Autre";
  }
}

function parseOptionalDate(raw: string | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function parseSvExpenseDocumentAction(
  formData: FormData,
): Promise<SvExpenseOcrState> {
  const user = await requireUser();
  if (!hasPermission(user, "sv.expenses.manage") && !user.isSuperAdmin) {
    return { ok: false, error: "Permission refusée." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return { ok: false, error: "Choisissez un PDF ou une image à lire." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Fichier trop volumineux (max 12 Mo)." };
  }
  const mime = file.type || "application/octet-stream";
  if (!ALLOWED_MIME.has(mime)) {
    return {
      ok: false,
      error: "Type de fichier non autorisé (PDF ou image).",
    };
  }

  const categoryRaw = String(formData.get("categoryHint") ?? "");
  const categoryHint = CATEGORIES.includes(
    categoryRaw as (typeof CATEGORIES)[number],
  )
    ? (categoryRaw as SvExpenseCategory)
    : undefined;

  const bytes = Buffer.from(await file.arrayBuffer());
  const result = await parseExpenseDocument({
    bytes,
    mime,
    categoryHint,
  });
  if (!result.ok) return result;

  return {
    ok: true,
    fields: result.fields,
    detected: result.detected,
    source: result.source,
    confidence: result.confidence,
    warnings: result.warnings,
  };
}

export async function createSvExpenseInvoice(
  _prev: SvExpenseActionState,
  formData: FormData,
): Promise<SvExpenseActionState> {
  const user = await requireUser();
  if (!hasPermission(user, "sv.expenses.manage") && !user.isSuperAdmin) {
    return { ok: false, error: "Permission refusée." };
  }

  const parsed = createSchema.safeParse({
    category: formData.get("category"),
    vendorName: formData.get("vendorName"),
    vendorRef: formData.get("vendorRef") ?? "",
    number: formData.get("number") ?? "",
    issuedAt: formData.get("issuedAt"),
    dueAt: formData.get("dueAt") ?? "",
    periodStart: formData.get("periodStart") ?? "",
    periodEnd: formData.get("periodEnd") ?? "",
    periodLabel: formData.get("periodLabel") ?? "",
    totalHt: formData.get("totalHt") ?? 0,
    totalVat: formData.get("totalVat") ?? 0,
    totalTtc: formData.get("totalTtc"),
    object: formData.get("object") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides.",
    };
  }

  const issuedAt = parseOptionalDate(parsed.data.issuedAt);
  if (!issuedAt) {
    return { ok: false, error: "Date d’émission invalide." };
  }

  const file = formData.get("file");
  let fileBytes: Buffer | null = null;
  let fileName: string | null = null;
  let fileMime: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) {
      return { ok: false, error: "Fichier trop volumineux (max 12 Mo)." };
    }
    const mime = file.type || "application/octet-stream";
    if (!ALLOWED_MIME.has(mime)) {
      return {
        ok: false,
        error: "Type de fichier non autorisé (PDF ou image).",
      };
    }
    fileBytes = Buffer.from(await file.arrayBuffer());
    fileName = file.name;
    fileMime = mime;
  }

  let invoiceId: string;
  try {
    const invoice = await prisma.svExpenseInvoice.create({
      data: {
        category: parsed.data.category,
        status: "EMISE",
        vendorName: parsed.data.vendorName,
        vendorRef: parsed.data.vendorRef || null,
        number: parsed.data.number || null,
        issuedAt,
        dueAt: parseOptionalDate(parsed.data.dueAt),
        periodStart: parseOptionalDate(parsed.data.periodStart),
        periodEnd: parseOptionalDate(parsed.data.periodEnd),
        periodLabel: parsed.data.periodLabel || null,
        totalHt: parsed.data.totalHt,
        totalVat: parsed.data.totalVat,
        totalTtc: parsed.data.totalTtc,
        amountPaid: 0,
        object: parsed.data.object || null,
        notes: parsed.data.notes || null,
        createdById: user.id,
      },
    });
    invoiceId = invoice.id;

    if (fileBytes && fileName && fileMime) {
      await uploadSvExpenseBytes({
        expenseId: invoice.id,
        category: invoice.category,
        originalName: fileName,
        mime: fileMime,
        bytes: fileBytes,
        createdById: user.id,
      });
    }
  } catch {
    return { ok: false, error: "Création de la charge impossible." };
  }

  revalidatePath("/suivi/charges");
  revalidatePath("/suivi");
  return redirectWithFlash(`/suivi/charges/${invoiceId}`, "Charge enregistrée.");
}

export async function recordSvExpensePayment(
  _prev: SvExpenseActionState,
  formData: FormData,
): Promise<SvExpenseActionState> {
  const user = await requireUser();
  if (!hasPermission(user, "sv.expenses.manage") && !user.isSuperAdmin) {
    return { ok: false, error: "Permission refusée." };
  }

  const parsed = paymentSchema.safeParse({
    invoiceId: formData.get("invoiceId"),
    amount: formData.get("amount"),
    paidAt: formData.get("paidAt"),
    method: formData.get("method") ?? "",
    reference: formData.get("reference") ?? "",
    note: formData.get("note") ?? "",
    mirrorMovement: formData.get("mirrorMovement") ?? "1",
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides.",
    };
  }

  const invoice = await prisma.svExpenseInvoice.findUnique({
    where: { id: parsed.data.invoiceId },
  });
  if (!invoice || invoice.status === "ANNULEE" || invoice.status === "BROUILLON") {
    return { ok: false, error: "Paiement impossible sur cette charge." };
  }

  const reste = invoiceReste(invoice);
  if (parsed.data.amount > reste) {
    return { ok: false, error: `Montant supérieur au reste (${reste} F).` };
  }

  const paidAt = parseOptionalDate(parsed.data.paidAt);
  if (!paidAt) return { ok: false, error: "Date de paiement invalide." };

  const wantMirror =
    parsed.data.mirrorMovement === "1" &&
    (hasPermission(user, "sv.movements.manage") || user.isSuperAdmin);

  // Pool Prisma max=1 : résoudre le compte HORS transaction interactive
  // (sinon deadlock / timeout → « Enregistrement du paiement impossible »).
  let mirrorAccountId: string | null = null;
  if (wantMirror) {
    try {
      const account = await getSvAccountByKind(
        inferAccountKindFromPaymentMethod(parsed.data.method),
        prisma,
        SV_COUNTRY_DEFAULT,
      );
      mirrorAccountId = account.id;
    } catch (e) {
      console.error("[recordSvExpensePayment] compte trésorerie", e);
      return {
        ok: false,
        error: "Compte de trésorerie introuvable pour ce mode de paiement.",
      };
    }
  }

  const receipt = formData.get("receipt");
  let receiptBytes: Buffer | null = null;
  let receiptName: string | null = null;
  let receiptMime: string | null = null;
  if (receipt instanceof File && receipt.size > 0) {
    if (receipt.size > MAX_UPLOAD_BYTES) {
      return { ok: false, error: "Reçu trop volumineux (max 12 Mo)." };
    }
    const mime = receipt.type || "application/octet-stream";
    if (!ALLOWED_MIME.has(mime)) {
      return {
        ok: false,
        error: "Type de reçu non autorisé (PDF ou image).",
      };
    }
    receiptBytes = Buffer.from(await receipt.arrayBuffer());
    receiptName = receipt.name;
    receiptMime = mime;
  }

  let paymentId: string;
  try {
    paymentId = await prisma.$transaction(async (tx) => {
      const payment = await tx.svExpensePayment.create({
        data: {
          invoiceId: invoice.id,
          amount: parsed.data.amount,
          paidAt,
          method: parsed.data.method || null,
          reference: parsed.data.reference || null,
          note: parsed.data.note || null,
        },
      });
      const amountPaid = invoice.amountPaid + parsed.data.amount;
      const status = deriveInvoiceStatus(
        invoice.totalTtc,
        amountPaid,
        invoice.status,
      );
      await tx.svExpenseInvoice.update({
        where: { id: invoice.id },
        data: { amountPaid, status },
      });

      if (mirrorAccountId) {
        // Charges hors scope pays V1 → miroir cash toujours Mali (jamais Togo).
        await tx.svCashMovement.create({
          data: {
            movedAt: paidAt,
            direction: "OUT",
            amount: parsed.data.amount,
            category: movementCategoryFor(invoice.category),
            description:
              invoice.object ??
              `Paiement charge ${invoice.number ?? invoice.vendorName}`,
            beneficiary: invoice.vendorName,
            paymentMethod: parsed.data.method || null,
            reference: parsed.data.reference || null,
            accountId: mirrorAccountId,
            countsTowardBalance: countsTowardBalanceForDate(paidAt),
            linkedExpenseInvoiceId: invoice.id,
            linkedExpensePaymentId: payment.id,
            createdById: user.id,
          },
        });
      }

      return payment.id;
    });
  } catch (e) {
    console.error("[recordSvExpensePayment]", e);
    return { ok: false, error: "Enregistrement du paiement impossible." };
  }

  let flash = "Paiement enregistré.";
  if (receiptBytes && receiptName && receiptMime) {
    try {
      await uploadSvExpensePaymentReceiptBytes({
        expenseId: invoice.id,
        paymentId,
        category: invoice.category,
        originalName: receiptName,
        mime: receiptMime,
        bytes: receiptBytes,
        createdById: user.id,
      });
    } catch (e) {
      console.error("[recordSvExpensePayment] reçu GED", e);
      flash =
        "Paiement enregistré. Le reçu n’a pas pu être classé en GED — réessayez depuis la fiche.";
    }
  }

  revalidatePath(`/suivi/charges/${invoice.id}`);
  revalidatePath("/suivi/charges");
  revalidatePath("/suivi/mouvements");
  revalidatePath("/suivi/comptes");
  revalidatePath("/suivi");
  return redirectWithFlash(`/suivi/charges/${invoice.id}`, flash);
}

/**
 * Attache un reçu GED à un paiement déjà enregistré (sans reçu).
 * Lié à `sv_expense_payment` + inventaire `sv_expense_invoice` (pas
 * d’écrasement de la facture `gedDocumentId`).
 */
export async function attachSvExpensePaymentReceipt(
  paymentId: string,
  formData: FormData,
): Promise<SvExpenseActionState> {
  const user = await requireUser();
  if (!hasPermission(user, "sv.expenses.manage") && !user.isSuperAdmin) {
    return { ok: false, error: "Permission refusée." };
  }

  const payment = await prisma.svExpensePayment.findUnique({
    where: { id: paymentId },
    include: {
      invoice: { select: { id: true, category: true, status: true } },
    },
  });
  if (!payment || payment.invoice.status === "ANNULEE") {
    return { ok: false, error: "Paiement introuvable." };
  }

  const existing = await prisma.documentLink.findFirst({
    where: {
      entityType: SV_GED_ENTITY.EXPENSE_PAYMENT,
      entityId: payment.id,
      document: { status: "ACTIVE", softDeletedAt: null },
    },
    select: { id: true },
  });
  if (existing) {
    return { ok: false, error: "Ce paiement a déjà un reçu en GED." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return { ok: false, error: "Choisissez un PDF ou une image du reçu." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Reçu trop volumineux (max 12 Mo)." };
  }
  const mime = file.type || "application/octet-stream";
  if (!ALLOWED_MIME.has(mime)) {
    return { ok: false, error: "Type non autorisé (PDF ou image)." };
  }

  try {
    await uploadSvExpensePaymentReceiptBytes({
      expenseId: payment.invoice.id,
      paymentId: payment.id,
      category: payment.invoice.category,
      originalName: file.name,
      mime,
      bytes: Buffer.from(await file.arrayBuffer()),
      createdById: user.id,
    });
  } catch (e) {
    console.error("[attachSvExpensePaymentReceipt]", e);
    return { ok: false, error: "Classement du reçu en GED impossible." };
  }

  revalidatePath(`/suivi/charges/${payment.invoice.id}`);
  revalidatePath("/suivi/charges");
  return redirectWithFlash(
    `/suivi/charges/${payment.invoice.id}`,
    "Reçu classé en GED.",
  );
}
