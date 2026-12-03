/**
 * Importe EDM nov. + loyer déc. (PDF) → charges Suivi + GED.
 * Usage: npx tsx --env-file=.env.local scripts/import-sv-expense-pdfs.ts
 *
 * Idempotent via sourceDocument. Ne touche pas Auth / MDP.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createPrisma } from "@/lib/create-prisma";
import { parseExpenseDocument } from "@/lib/suivi/expense-ocr";
import { uploadSvExpenseBytes } from "@/lib/suivi/ged";
import { SV_SEED_EXPENSE_INVOICES } from "@/lib/suivi/expense-seed-data";

const TARGETS = [
  "docs/Fac-edm-novembre.pdf",
  "docs/FACTURE_LOYER_DEC.pdf",
] as const;

async function main() {
  const prisma = createPrisma();
  const actor =
    (await prisma.user.findFirst({
      where: { isSuperAdmin: true },
      select: { id: true },
    })) ?? (await prisma.user.findFirst({ select: { id: true } }));
  if (!actor) {
    console.error("✗ Aucun user — abort.");
    process.exit(1);
  }

  for (const rel of TARGETS) {
    const abs = join(process.cwd(), rel);
    if (!existsSync(abs)) {
      console.error(`✗ manquant ${rel}`);
      continue;
    }
    const seed = SV_SEED_EXPENSE_INVOICES.find((e) => e.sourceDocument === rel);
    if (!seed) {
      console.error(`✗ pas dans seed-data : ${rel}`);
      continue;
    }

    console.log(`\n→ ${rel}`);
    const bytes = readFileSync(abs);
    const ocr = await parseExpenseDocument({
      bytes,
      mime: "application/pdf",
    });
    if (ocr.ok) {
      console.log(
        `  OCR ${ocr.confidence} · ${ocr.fields.number || "?"} · TTC ${ocr.fields.totalTtc}`,
      );
    } else {
      console.log(`  OCR échec (on utilise seed) : ${ocr.error}`);
    }

    const fields = ocr.ok ? ocr.fields : null;
    const data = {
      category: fields?.category ?? seed.category,
      status: seed.status,
      vendorName: fields?.vendorName || seed.vendorName,
      vendorRef: fields?.vendorRef || seed.vendorRef || null,
      number: fields?.number || seed.number,
      issuedAt: new Date(fields?.issuedAt || seed.issuedAt),
      dueAt: fields?.dueAt
        ? new Date(fields.dueAt)
        : seed.dueAt
          ? new Date(seed.dueAt)
          : null,
      periodStart: fields?.periodStart
        ? new Date(fields.periodStart)
        : seed.periodStart
          ? new Date(seed.periodStart)
          : null,
      periodEnd: fields?.periodEnd
        ? new Date(fields.periodEnd)
        : seed.periodEnd
          ? new Date(seed.periodEnd)
          : null,
      periodLabel: fields?.periodLabel || seed.periodLabel || null,
      totalHt: fields?.totalHt || seed.totalHt,
      totalVat: fields?.totalVat || seed.totalVat,
      totalTtc:
        fields && fields.totalTtc > 0 ? fields.totalTtc : seed.totalTtc,
      amountPaid: 0,
      object: fields?.object || seed.object,
      notes: seed.notes ?? fields?.notes ?? null,
    };

    const existing = await prisma.svExpenseInvoice.findUnique({
      where: { sourceDocument: rel },
      select: { id: true, gedDocumentId: true },
    });

    let expenseId: string;
    if (existing) {
      await prisma.svExpenseInvoice.update({
        where: { id: existing.id },
        data,
      });
      expenseId = existing.id;
      console.log(`  ✓ resync ${data.number} (${expenseId})`);
    } else {
      const row = await prisma.svExpenseInvoice.create({
        data: {
          ...data,
          sourceDocument: rel,
          createdById: actor.id,
        },
        select: { id: true },
      });
      expenseId = row.id;
      console.log(`  ✓ créé ${data.number} (${expenseId})`);
    }

    if (!existing?.gedDocumentId) {
      try {
        const up = await uploadSvExpenseBytes({
          expenseId,
          category: data.category,
          originalName: rel.split("/").pop()!,
          mime: "application/pdf",
          bytes,
          createdById: actor.id,
        });
        console.log(`  ✓ GED ${up.documentId}`);
      } catch (e) {
        console.error("  ✗ GED", e);
      }
    } else {
      console.log(`  · GED déjà lié`);
    }
  }

  await prisma.$disconnect();
  console.log("\nOK import charges EDM nov. + loyer déc.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
