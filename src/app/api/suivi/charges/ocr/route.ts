import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/resolve";
import {
  EXPENSE_OCR_TIMEOUT_MS,
  parseExpenseDocument,
} from "@/lib/suivi/expense-ocr";

export const runtime = "nodejs";
/** OCR scan + Tesseract — plafond court (évite hang 300s). */
export const maxDuration = 60;

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

/**
 * POST multipart `file` → champs charge préremplis.
 * Isolé de la Server Action : tracing WASM Tesseract + timeout contrôlé.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!hasPermission(user, "sv.expenses.manage") && !user.isSuperAdmin) {
      return NextResponse.json(
        { ok: false, error: "Permission refusée." },
        { status: 403 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size <= 0) {
      return NextResponse.json(
        { ok: false, error: "Choisissez un PDF ou une image à lire." },
        { status: 400 },
      );
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Fichier trop volumineux (max 12 Mo)." },
        { status: 400 },
      );
    }
    const mime = file.type || "application/octet-stream";
    if (!ALLOWED_MIME.has(mime)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Type de fichier non autorisé (PDF ou image).",
        },
        { status: 400 },
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const result = await parseExpenseDocument({ bytes, mime });

    if (!result.ok) {
      return NextResponse.json(result, { status: 422 });
    }

    return NextResponse.json({
      ok: true,
      fields: result.fields,
      detected: result.detected,
      source: result.source,
      confidence: result.confidence,
      warnings: result.warnings,
      timeoutMs: EXPENSE_OCR_TIMEOUT_MS,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Lecture interrompue. Réessayez ou saisissez les champs à la main.",
      },
      { status: 500 },
    );
  }
}
