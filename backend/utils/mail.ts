/**
 * Campus SMTP via the department relay (typically 144.214.39.179:25, no auth).
 * MAIL_FROM must be @cityu.edu.hk or we fall back to ds.go@cityu.edu.hk.
 */
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { EmailStatus } from "@prisma/client";
import { prisma } from "../database/index.js";
import { attachmentForRecipient, withManualNote } from "../services/manualService.js";
import type { MailComposeOptions, MailFileAttachment } from "./mailCompose.js";
import { logger } from "./logger.js";
import { normalizeLastName, personDisplayName } from "./names.js";
import { resolveTemplateName } from "./templateNames.js";

const MIN_SEND_GAP_MS = 1500;
const RATE_LIMIT_RETRIES = 4;
let lastSendAt = 0;
let sharedTransporter: Transporter | null | undefined;

export function systemLink() {
  const listed = (process.env.SYSTEM_URL ?? process.env.FRONTEND_ORIGIN ?? "")
    .split(",")
    .map((value) => value.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const preferred = listed.find((url) => !/localhost|127\.0\.0\.1/i.test(url));
  const chosen = preferred || listed[0];
  if (!chosen) return "http://localhost:3020/research";
  if (chosen.includes("/research")) return chosen;
  return `${chosen}/research`;
}

function withPersonNames(params: Record<string, string>) {
  const next = { ...params };
  const assign = (firstKey: string, lastKey: string, nameKey: string) => {
    const first = next[firstKey] ?? "";
    const last = next[lastKey] ?? "";
    if (!first && !last) return;
    next[lastKey] = normalizeLastName(last);
    next[nameKey] = personDisplayName(first, last);
  };
  assign("firstname", "lastname", "name");
  assign("student_firstname", "student_lastname", "student_name");
  assign("supervisor_firstname", "supervisor_lastname", "supervisor_name");
  assign("sup_firstname", "sup_lastname", "sup_name");
  return next;
}

function withSystemLink(params: Record<string, string>) {
  const url = params.system_link?.trim() || systemLink();
  return { ...params, system_link: url, link: params.link?.trim() || url };
}

export function fillPlaceholders(template: string, params: Record<string, string>) {
  const keys = Object.keys(params).sort((a, b) => b.length - a.length);
  let out = template;
  for (const key of keys) {
    out = out.replaceAll(`{${key}}`, params[key] ?? "");
  }
  return out.replace(/\{(\w+)\}/g, "");
}

function mailFrom() {
  const configured = (process.env.MAIL_FROM || "").trim();
  if (/^[^\s@]+@cityu\.edu\.hk$/i.test(configured)) return configured;
  return "ds.go@cityu.edu.hk";
}

function mailFromHeader() {
  return `"Department of Data Science" <${mailFrom()}>`;
}

function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST?.trim());
}

function getTransporter(): Transporter | null {
  if (sharedTransporter !== undefined) return sharedTransporter;
  sharedTransporter = createTransporter();
  return sharedTransporter;
}

function createTransporter(): Transporter | null {
  if (!smtpConfigured()) return null;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST?.trim(),
    port: Number(process.env.SMTP_PORT ?? 25),
    secure: process.env.SMTP_SECURE === "true",
    auth: user && pass ? { user, pass } : undefined,
    ignoreTLS: true,
    requireTLS: false,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
}

function smtpErrorMessage(error: unknown) {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: unknown }).response;
    if (typeof response === "string" && response.trim()) return response.trim();
  }
  return error instanceof Error ? error.message : "SMTP send failed";
}

function isRateLimited(error: unknown) {
  const message = smtpErrorMessage(error);
  return /\b421\b/.test(message) || /rate limit/i.test(message);
}

async function paceSends() {
  const wait = lastSendAt + MIN_SEND_GAP_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastSendAt = Date.now();
}

function ensureLoginUrl(body: string) {
  const url = systemLink();
  if (body.includes(url)) return body;
  return `${body.replace(/\s+$/, "")}\n\nLog in here: ${url}\n`;
}

function nodemailerAttachments(files?: MailFileAttachment[]) {
  if (!files?.length) return undefined;
  return files.map((file) => ({
    filename: file.filename,
    contentType: file.contentType,
    content: file.content,
    path: file.path,
  }));
}

function mergeAttachments(manual: MailFileAttachment | undefined, extra?: MailFileAttachment[]) {
  const attachments: MailFileAttachment[] = [];
  if (manual) attachments.push(manual);
  if (extra) {
    const taken = new Set(attachments.map((item) => item.filename.toLowerCase()));
    for (const file of extra) {
      if (taken.has(file.filename.toLowerCase())) continue;
      attachments.push(file);
      taken.add(file.filename.toLowerCase());
    }
  }
  return attachments.length ? attachments : undefined;
}

async function deliver(options: {
  to: string;
  subject: string;
  body: string;
  templateName: string;
  cc?: string[];
  bcc?: string[];
  attachments?: MailFileAttachment[];
}) {
  const transporter = getTransporter();
  if (!transporter) {
    throw new Error("SMTP is not configured");
  }
  const from = mailFrom();
  const cc = options.cc?.filter(Boolean) ?? [];
  const bcc = options.bcc?.filter(Boolean) ?? [];
  const envelopeTo = [options.to, ...cc, ...bcc];
  let lastError: unknown;
  for (let attempt = 0; attempt < RATE_LIMIT_RETRIES; attempt += 1) {
    try {
      await paceSends();
      await transporter.sendMail({
        from: mailFromHeader(),
        sender: from,
        replyTo: from,
        envelope: { from, to: envelopeTo },
        to: options.to,
        cc: cc.length ? cc : undefined,
        bcc: bcc.length ? bcc : undefined,
        subject: options.subject,
        text: options.body,
        attachments: nodemailerAttachments(options.attachments),
      });
      return;
    } catch (error) {
      lastError = error;
      const rateLimited = isRateLimited(error);
      logger.warn(
        "mail",
        rateLimited
          ? `SMTP 421 rate limit while sending ${options.templateName}; retry ${attempt + 1}/${RATE_LIMIT_RETRIES}`
          : `SMTP send failed for ${options.templateName}`,
        { to: options.to, attempt: attempt + 1 },
        error,
      );
      if (!rateLimited || attempt === RATE_LIMIT_RETRIES - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("SMTP send failed");
}

export async function verifySmtp() {
  const transporter = getTransporter();
  if (!transporter) {
    logger.warn("mail", "SMTP is not configured (SMTP_HOST empty).");
    return false;
  }
  try {
    await transporter.verify();
    logger.info("mail", "SMTP connected", {
      host: process.env.SMTP_HOST ?? "",
      port: Number(process.env.SMTP_PORT ?? 25),
      from: mailFrom(),
    });
    return true;
  } catch (error) {
    logger.error("mail", "SMTP verify failed.", { host: process.env.SMTP_HOST ?? "" }, error);
    return false;
  }
}

async function recipientSnapshot(studentEid: string | undefined, toEmail: string) {
  if (studentEid) {
    const byEid = await prisma.user.findUnique({
      where: { eid: studentEid },
      select: { eid: true, studentId: true, role: true },
    });
    if (byEid) return { studentEid: byEid.eid, studentId: byEid.studentId, role: byEid.role };
  }
  const byEmail = await prisma.user.findFirst({
    where: { email: toEmail },
    select: { eid: true, studentId: true, role: true },
  });
  if (byEmail) {
    return { studentEid: studentEid ?? byEmail.eid, studentId: byEmail.studentId, role: byEmail.role };
  }
  return { studentEid: studentEid ?? null, studentId: null, role: null };
}

async function writeEmailLog(data: {
  toEmail: string;
  studentEid?: string | null;
  studentId?: string | null;
  role?: "staff" | "teacher" | "student" | null;
  subject: string;
  template: string;
  status: EmailStatus;
  errorMessage?: string;
}) {
  return prisma.emailLog.create({
    data: {
      toEmail: data.toEmail,
      studentEid: data.studentEid,
      studentId: data.studentId,
      role: data.role ?? undefined,
      subject: data.subject,
      template: data.template,
      status: data.status,
      errorMessage: data.errorMessage,
    },
  });
}

export async function sendDirectMail(options: {
  to: string;
  studentEid?: string;
  subject: string;
  body: string;
  template?: string;
  cc?: string[];
  bcc?: string[];
  extraAttachments?: MailFileAttachment[];
} & MailComposeOptions) {
  const templateName = options.template || "Custom";
  const attachment = await attachmentForRecipient(options.to, {
    templateName,
    attach: options.attachManual,
  });
  const body = withManualNote(ensureLoginUrl(options.body), Boolean(attachment));
  let status: EmailStatus = EmailStatus.failed;
  let errorMessage: string | undefined;
  try {
    await deliver({
      to: options.to,
      cc: options.cc,
      bcc: options.bcc,
      subject: options.subject,
      body,
      templateName,
      attachments: mergeAttachments(attachment, options.extraAttachments),
    });
    status = EmailStatus.success;
  } catch (error) {
    errorMessage = smtpErrorMessage(error);
    logger.error("mail", "Direct mail was not delivered", { to: options.to, template: templateName }, error);
    status = EmailStatus.failed;
  }
  const who = await recipientSnapshot(options.studentEid, options.to);
  return writeEmailLog({
    toEmail: options.to,
    studentEid: who.studentEid,
    studentId: who.studentId,
    role: who.role,
    subject: options.subject,
    template: templateName,
    status,
    errorMessage,
  });
}

export async function sendTemplatedMail(options: {
  templateName: string;
  to: string;
  studentEid?: string;
  params: Record<string, string>;
  cc?: string[];
  bcc?: string[];
  extraAttachments?: MailFileAttachment[];
} & MailComposeOptions) {
  const templateName = resolveTemplateName(options.templateName);
  const template = await prisma.emailTemplate.findUnique({ where: { name: templateName } });
  const params = withSystemLink(withPersonNames(options.params));
  const subject = template ? fillPlaceholders(template.subject, params) : templateName;
  const attachment = await attachmentForRecipient(options.to, {
    templateName,
    attach: options.attachManual,
  });
  const body = withManualNote(
    ensureLoginUrl(template ? fillPlaceholders(template.body, params) : JSON.stringify(params)),
    Boolean(attachment),
  );
  let status: EmailStatus = EmailStatus.failed;
  let errorMessage: string | undefined;
  try {
    await deliver({
      to: options.to,
      cc: options.cc,
      bcc: options.bcc,
      subject,
      body,
      templateName,
      attachments: mergeAttachments(attachment, options.extraAttachments),
    });
    status = EmailStatus.success;
  } catch (error) {
    errorMessage = smtpErrorMessage(error);
    logger.error("mail", "Templated mail was not delivered", { to: options.to, template: templateName }, error);
    status = EmailStatus.failed;
  }
  const who = await recipientSnapshot(options.studentEid, options.to);
  return writeEmailLog({
    toEmail: options.to,
    studentEid: who.studentEid,
    studentId: who.studentId,
    role: who.role,
    subject,
    template: templateName,
    status,
    errorMessage,
  });
}
