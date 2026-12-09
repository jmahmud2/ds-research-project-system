/**
 * Staff compose extras: Cc/Bcc address lists and extra file attachments.
 */
import path from "node:path";
import { AppError } from "./errors.js";

export const MAX_COMPOSE_FILES = 5;
export const MAX_COMPOSE_FILE_BYTES = 5 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".csv",
  ".txt",
  ".rtf",
  ".zip",
]);

export type MailFileAttachment = {
  filename: string;
  contentType: string;
  path?: string;
  content?: Buffer;
};

export type MailComposeOptions = {
  cc?: string[];
  bcc?: string[];
  extraAttachments?: MailFileAttachment[];
  attachManual?: boolean;
};

export function parseBoolFlag(value: unknown, fallback: boolean) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  const text = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(text)) return true;
  if (["0", "false", "no", "off"].includes(text)) return false;
  return fallback;
}

/** Split a typed Cc/Bcc field on commas or semicolons. */
export function parseAddressList(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join(",") : typeof value === "string" ? value : "";
  const emails = raw
    .split(/[,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const unique: string[] = [];
  for (const email of emails) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, `Enter a valid email address (${email}).`, "INVALID_EMAIL");
    }
    const key = email.toLowerCase();
    if (!unique.some((item) => item.toLowerCase() === key)) unique.push(email);
  }
  if (unique.length > 10) {
    throw new AppError(400, "You can add up to 10 addresses in Cc or Bcc.", "TOO_MANY_ADDRESSES");
  }
  return unique;
}

export function sanitizeAttachmentName(originalName: string) {
  const base = path.basename(originalName).replace(/[^\w.\- ()[\]]+/g, "_").trim();
  return base || "attachment";
}

export function assertAllowedComposeFile(originalName: string) {
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new AppError(
      400,
      "That file type cannot be attached. Use PDF, Office, image, CSV, text, or ZIP files.",
      "FILE_TYPE",
    );
  }
}

export function extraAttachmentsFromUploads(
  files: { originalname: string; mimetype: string; size: number; buffer: Buffer }[] | undefined,
): MailFileAttachment[] {
  if (!files || files.length === 0) return [];
  if (files.length > MAX_COMPOSE_FILES) {
    throw new AppError(400, `You can attach up to ${MAX_COMPOSE_FILES} files.`, "TOO_MANY_FILES");
  }
  return files.map((file) => {
    assertAllowedComposeFile(file.originalname);
    if (file.size > MAX_COMPOSE_FILE_BYTES) {
      throw new AppError(400, "Each attachment must be 5 MB or smaller.", "FILE_TOO_LARGE");
    }
    return {
      filename: sanitizeAttachmentName(file.originalname),
      contentType: file.mimetype || "application/octet-stream",
      content: file.buffer,
    };
  });
}
