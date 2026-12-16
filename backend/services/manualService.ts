/**
 * Staff User Manual Management: one PDF per role (staff, professor, student).
 * Files live under backend/uploads/manuals/. Outgoing mail attaches the recipient's file.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { resolveTemplateName } from "../utils/templateNames.js";

export const MANUAL_AUDIENCES = ["staff", "professor", "student"] as const;
export type ManualAudience = (typeof MANUAL_AUDIENCES)[number];

const MANUAL_DIR = path.join(process.cwd(), "uploads", "manuals");
const MAX_BYTES = 10 * 1024 * 1024;
const MANUAL_NOTE = "The user manual for your role is attached.";
const ATTACHMENT_TTL_MS = 60_000;

type RoleAttachment = { filename: string; path: string; contentType: "application/pdf" };
const attachmentCache = new Map<string, { at: number; value: RoleAttachment | undefined }>();

export function clearManualAttachmentCache() {
  attachmentCache.clear();
}

const DOWNLOAD_NAME: Record<ManualAudience, string> = {
  staff: "DS-Research-Staff-Manual.pdf",
  professor: "DS-Research-Professor-Manual.pdf",
  student: "DS-Research-Student-Manual.pdf",
};

export function isManualAudience(value: string): value is ManualAudience {
  return (MANUAL_AUDIENCES as readonly string[]).includes(value);
}

export function audienceForRole(role: "staff" | "teacher" | "student"): ManualAudience {
  return role === "teacher" ? "professor" : role;
}

function storedName(audience: ManualAudience) {
  return `${audience}.pdf`;
}

async function ensureDir() {
  await fs.mkdir(MANUAL_DIR, { recursive: true });
}

export async function listManuals() {
  const rows = await prisma.userManual.findMany();
  const byAudience = new Map(rows.map((row) => [row.audience, row]));
  return MANUAL_AUDIENCES.map((audience) => {
    const row = byAudience.get(audience);
    return {
      audience,
      label: audience === "staff" ? "Staff" : audience === "professor" ? "Professor" : "Student",
      originalName: row?.originalName ?? null,
      sizeBytes: row?.sizeBytes ?? null,
      uploadedAt: row?.uploadedAt ?? null,
      downloadName: DOWNLOAD_NAME[audience],
    };
  });
}

export async function getManualFile(audience: ManualAudience) {
  const row = await prisma.userManual.findUnique({ where: { audience } });
  if (!row) throw new AppError(404, "No user manual has been uploaded for this role yet.", "MANUAL_MISSING");
  try {
    await fs.access(row.storedPath);
  } catch {
    throw new AppError(404, "The uploaded file is missing on disk. Upload it again.", "MANUAL_FILE_MISSING");
  }
  return { ...row, downloadName: DOWNLOAD_NAME[audience] };
}

export async function registerManualsFromDisk() {
  await ensureDir();
  for (const audience of MANUAL_AUDIENCES) {
    const storedPath = path.join(MANUAL_DIR, storedName(audience));
    let buffer: Buffer;
    try {
      buffer = await fs.readFile(storedPath);
    } catch {
      continue;
    }
    if (buffer.length === 0 || !buffer.subarray(0, 5).toString("ascii").startsWith("%PDF")) continue;
    const existing = await prisma.userManual.findUnique({ where: { audience } });
    if (!existing) {
      await prisma.userManual.create({
        data: {
          audience,
          originalName: DOWNLOAD_NAME[audience],
          storedPath,
          mimeType: "application/pdf",
          sizeBytes: buffer.length,
        },
      });
      continue;
    }
    if (existing.sizeBytes === buffer.length && existing.storedPath === storedPath) continue;
    await prisma.userManual.update({
      where: { audience },
      data: {
        storedPath,
        mimeType: "application/pdf",
        sizeBytes: buffer.length,
      },
    });
  }
}

export async function saveManual(audience: ManualAudience, buffer: Buffer, originalName: string) {
  if (buffer.length === 0) throw new AppError(400, "The file is empty.", "EMPTY_FILE");
  if (buffer.length > MAX_BYTES) throw new AppError(400, "The PDF must be 10 MB or smaller.", "FILE_TOO_LARGE");
  if (!buffer.subarray(0, 5).toString("ascii").startsWith("%PDF")) {
    throw new AppError(400, "Upload a PDF file.", "NOT_PDF");
  }
  const safeName = path.basename(originalName).replace(/[^\w.\- ()[\]]+/g, "_") || DOWNLOAD_NAME[audience];
  await ensureDir();
  const storedPath = path.join(MANUAL_DIR, storedName(audience));
  await fs.writeFile(storedPath, buffer);
  clearManualAttachmentCache();
  const row = await prisma.userManual.upsert({
    where: { audience },
    update: {
      originalName: safeName,
      storedPath,
      mimeType: "application/pdf",
      sizeBytes: buffer.length,
    },
    create: {
      audience,
      originalName: safeName,
      storedPath,
      mimeType: "application/pdf",
      sizeBytes: buffer.length,
    },
  });
  return {
    audience,
    originalName: row.originalName,
    sizeBytes: row.sizeBytes,
    uploadedAt: row.uploadedAt,
    downloadName: DOWNLOAD_NAME[audience],
  };
}

/** SMTP tests skip the booklet. Staff compose can turn the attachment off. */
export function shouldAttachRoleManual(templateName?: string, attach = true) {
  if (!attach) return false;
  return resolveTemplateName(templateName ?? "") !== "SmtpTest";
}

export async function attachmentForRecipient(
  toEmail: string,
  options?: { templateName?: string; attach?: boolean },
) {
  if (!shouldAttachRoleManual(options?.templateName, options?.attach ?? true)) return undefined;
  const cached = attachmentCache.get(toEmail);
  if (cached && Date.now() - cached.at < ATTACHMENT_TTL_MS) return cached.value;
  const user = await prisma.user.findFirst({
    where: { email: toEmail },
    select: { role: true },
  });
  if (!user) {
    attachmentCache.set(toEmail, { at: Date.now(), value: undefined });
    return undefined;
  }
  const audience = audienceForRole(user.role);
  const row = await prisma.userManual.findUnique({ where: { audience } });
  if (!row) {
    attachmentCache.set(toEmail, { at: Date.now(), value: undefined });
    return undefined;
  }
  try {
    await fs.access(row.storedPath);
  } catch {
    attachmentCache.set(toEmail, { at: Date.now(), value: undefined });
    return undefined;
  }
  const value: RoleAttachment = {
    filename: DOWNLOAD_NAME[audience],
    path: row.storedPath,
    contentType: "application/pdf",
  };
  attachmentCache.set(toEmail, { at: Date.now(), value });
  return value;
}

export function withManualNote(body: string, attached: boolean) {
  if (!attached) {
    return body.replace(/\n*The user manual for your role is attached\.?\n*/gi, "\n");
  }
  if (/user manual for your role is attached/i.test(body)) return body;
  if (/\nRegards,/i.test(body)) {
    return body.replace(/\nRegards,/i, `\n${MANUAL_NOTE}\n\nRegards,`);
  }
  return `${body.replace(/\s+$/, "")}\n\n${MANUAL_NOTE}\n`;
}
