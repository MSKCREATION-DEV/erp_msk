import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ensureChild, ensureYearTree, folderCodeFromName } from "@/lib/ged/tree";
import { uploadGedObject } from "@/lib/ged/storage";

export const PROSPECT_DOC_ENTITY_TYPES = {
  OFFRE: "crm_prospect_offre",
  DEVIS: "crm_prospect_devis",
} as const;

export type ProspectDocKind = keyof typeof PROSPECT_DOC_ENTITY_TYPES;

export type ProspectDocItem = {
  id: string;
  originalName: string;
  mime: string;
  size: number;
  createdAt: string;
};

const PROSPECTS_ROOT_CODE = "06_PROSPECTS";
const PROSPECTS_ROOT_NAME = "Prospects";

function prospectFolderSlug(companyName: string, opportunityId: string): string {
  const base = folderCodeFromName(companyName).slice(0, 40);
  const suffix = opportunityId
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(-8)
    .toUpperCase();
  return `${base}_${suffix || "X"}`;
}

function storageSafeName(originalName: string): string {
  return originalName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u00a0/g, "_")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
}

/**
 * Assure `/{year}/06_PROSPECTS/{slug}/{Offres|Devis}`.
 */
export async function ensureProspectDocFolder(
  year: number,
  opportunityId: string,
  companyName: string,
  subFolder: "Offres" | "Devis",
  createdById?: string,
) {
  await ensureYearTree(year, createdById);

  const yearRoot = await prisma.documentFolder.findUniqueOrThrow({
    where: { path: `/${year}` },
    select: { id: true, path: true },
  });

  const prospectsRoot = await ensureChild(
    yearRoot.id,
    yearRoot.path,
    PROSPECTS_ROOT_CODE,
    PROSPECTS_ROOT_NAME,
    year,
    createdById,
  );

  const slug = prospectFolderSlug(companyName, opportunityId);
  const prospectFolder = await ensureChild(
    prospectsRoot.id,
    prospectsRoot.path,
    slug,
    companyName.trim().slice(0, 80) || "Prospect",
    year,
    createdById,
  );

  return ensureChild(
    prospectFolder.id,
    prospectFolder.path,
    subFolder,
    subFolder,
    year,
    createdById,
  );
}

export async function uploadProspectDocumentBytes(opts: {
  actorId: string;
  opportunityId: string;
  companyName: string;
  kind: ProspectDocKind;
  fileName: string;
  mime: string;
  bytes: Buffer;
}): Promise<{ documentId: string; originalName: string }> {
  const year = new Date().getFullYear();
  const subFolder = opts.kind === "OFFRE" ? "Offres" : "Devis";
  const folder = await ensureProspectDocFolder(
    year,
    opts.opportunityId,
    opts.companyName,
    subFolder,
    opts.actorId,
  );

  const safe = storageSafeName(opts.fileName || "document");
  const storagePath = `${folder.path.replace(/^\//, "")}/${Date.now()}_${safe}`;

  await uploadGedObject(storagePath, opts.bytes, opts.mime, { upsert: true });

  const checksum = createHash("sha256").update(opts.bytes).digest("hex");
  const entityType = PROSPECT_DOC_ENTITY_TYPES[opts.kind];

  const doc = await prisma.document.create({
    data: {
      folderId: folder.id,
      storagePath,
      originalName: opts.fileName || safe,
      mime: opts.mime,
      size: opts.bytes.byteLength,
      checksum,
      createdById: opts.actorId,
      links: {
        create: [
          {
            entityType,
            entityId: opts.opportunityId,
          },
        ],
      },
    },
    select: { id: true, originalName: true },
  });

  return { documentId: doc.id, originalName: doc.originalName };
}

export async function listProspectDocuments(opportunityId: string): Promise<{
  offres: ProspectDocItem[];
  devis: ProspectDocItem[];
}> {
  const links = await prisma.documentLink.findMany({
    where: {
      entityId: opportunityId,
      entityType: {
        in: [PROSPECT_DOC_ENTITY_TYPES.OFFRE, PROSPECT_DOC_ENTITY_TYPES.DEVIS],
      },
      document: {
        status: "ACTIVE",
        softDeletedAt: null,
      },
    },
    include: {
      document: {
        select: {
          id: true,
          originalName: true,
          mime: true,
          size: true,
          createdAt: true,
        },
      },
    },
    orderBy: { document: { createdAt: "desc" } },
  });

  const offres: ProspectDocItem[] = [];
  const devis: ProspectDocItem[] = [];

  for (const link of links) {
    const item: ProspectDocItem = {
      id: link.document.id,
      originalName: link.document.originalName,
      mime: link.document.mime,
      size: link.document.size,
      createdAt: link.document.createdAt.toISOString(),
    };
    if (link.entityType === PROSPECT_DOC_ENTITY_TYPES.OFFRE) {
      offres.push(item);
    } else if (link.entityType === PROSPECT_DOC_ENTITY_TYPES.DEVIS) {
      devis.push(item);
    }
  }

  return { offres, devis };
}
