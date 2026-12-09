/** User Management HTTP handlers. Staff-only. CSV import maps given-name and surname headings. */
import type { Request, Response } from "express";
import { z } from "zod";
import { userService } from "../services/userService.js";
import { AppError } from "../utils/errors.js";
import { sendCsv, sendXlsx } from "../utils/export.js";
import {
  extraAttachmentsFromUploads,
  parseAddressList,
  parseBoolFlag,
  type MailComposeOptions,
} from "../utils/mailCompose.js";

const createSchema = z.object({
  eid: z.string().min(1),
  studentId: z.string().optional().nullable(),
  email: z.string().min(1),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.enum(["staff", "teacher", "student"]),
  department: z.string().optional().nullable(),
  password: z.string().optional().nullable(),
  programme: z.string().optional().nullable(),
  course: z.string().optional().nullable(),
});

export async function list(req: Request, res: Response) {
  res.json(await userService.listUsers(req.query as Record<string, unknown>));
}

export async function create(req: Request, res: Response) {
  const user = await userService.create(createSchema.parse(req.body));
  res.status(201).json({ user });
}

export async function get(req: Request, res: Response) {
  res.json({ user: await userService.get(Number(req.params.id)) });
}

export async function update(req: Request, res: Response) {
  const body = createSchema.partial().parse(req.body);
  res.json({ user: await userService.update(Number(req.params.id), body) });
}

export async function removeOne(req: Request, res: Response) {
  res.json(await userService.remove([Number(req.params.id)], req.session.user?.id));
}

export async function removeMany(req: Request, res: Response) {
  const body = z.object({ ids: z.array(z.number()) }).parse(req.body);
  res.json(await userService.remove(body.ids, req.session.user?.id));
}

export async function sendPassword(req: Request, res: Response) {
  res.json(await userService.sendPasswordToUser(Number(req.params.id)));
}

export async function sendPasswords(req: Request, res: Response) {
  const body = z.object({ ids: z.array(z.number()) }).parse(req.body);
  res.json(await userService.sendPasswordsToUsers(body.ids));
}

const emailBodySchema = z.object({
  subject: z.string().min(1, "Subject is required"),
  body: z.string().min(1, "Body is required"),
  template: z.string().optional(),
  cc: z.union([z.string(), z.array(z.string())]).optional(),
  bcc: z.union([z.string(), z.array(z.string())]).optional(),
  attachManual: z.union([z.boolean(), z.string()]).optional(),
});

function uploadedFiles(req: Request) {
  return (req.files as Express.Multer.File[] | undefined) ?? [];
}

function composeExtras(
  req: Request,
  body: { cc?: unknown; bcc?: unknown; attachManual?: unknown },
): MailComposeOptions {
  return {
    cc: parseAddressList(body.cc),
    bcc: parseAddressList(body.bcc),
    extraAttachments: extraAttachmentsFromUploads(uploadedFiles(req)),
    attachManual: parseBoolFlag(body.attachManual, true),
  };
}

function parseIdList(value: unknown): number[] {
  let raw: unknown = value;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      raw = trimmed.startsWith("[") ? JSON.parse(trimmed) : trimmed.split(/[,]+/);
    } catch {
      throw new AppError(400, "Select at least one user.", "NO_USERS");
    }
  }
  const values = Array.isArray(raw) ? raw : raw == null ? [] : [raw];
  const ids = values.map((item) => Number(item)).filter((id) => Number.isInteger(id) && id > 0);
  return [...new Set(ids)];
}

export async function compose(req: Request, res: Response) {
  const source = req.body ?? {};
  const template = typeof source.template === "string" ? source.template.trim() : source.template;
  const fields = {
    subject: source.subject,
    body: source.body,
    template: template || undefined,
    cc: source.cc,
    bcc: source.bcc,
    attachManual: source.attachManual,
  };
  const body = emailBodySchema.parse(fields);
  const ids = parseIdList(source.ids);
  if (ids.length === 0) throw new AppError(400, "Select at least one user.", "NO_USERS");
  res.json(await userService.compose(ids, body, composeExtras(req, body)));
}

export async function supervisors(_req: Request, res: Response) {
  res.json({ supervisors: await userService.supervisors() });
}

export async function importCsv(req: Request, res: Response) {
  const file = req.file;
  const text = file ? file.buffer.toString("utf8") : typeof req.body?.csv === "string" ? req.body.csv : "";
  if (!text.trim()) {
    res.status(400).json({ error: "Upload a CSV file." });
    return;
  }
  const rows = parseUserCsv(text);
  const result = await userService.importCsv(rows);
  res.json({ created: result.created.length, errors: result.failed.map((row) => `${row.eid}: ${row.reason}`), failed: result.failed });
}

export async function exportUsers(req: Request, res: Response) {
  const result = await userService.listUsers({ ...req.query, page: 1, pageSize: 500 });
  const { headers, rows } = userService.userExportRows(result.items);
  if (req.query.format === "xlsx") {
    await sendXlsx(res, "users.xlsx", "Users", headers, rows);
    return;
  }
  sendCsv(res, "users.csv", headers, rows);
}

function parseUserCsv(text: string) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const header = splitCsvLine(lines[0]).map((cell) => cell.trim().toLowerCase().replace(/[\s_]+/g, ""));
  const index = (aliases: string[]) => header.findIndex((cell) => aliases.includes(cell));
  const eidI = index(["eid", "cityueid", "login", "username"]);
  const sidI = index(["studentid", "sid", "studentno"]);
  const emailI = index(["email", "e-mail", "mail"]);
  const givenI = index(["givennames", "givenname", "firstname", "first"]);
  const lastI = index(["surname", "lastname", "last", "familyname"]);
  const roleI = index(["role", "usertype", "type"]);
  const passwordI = index(["password"]);
  const programmeI = index(["programme", "program"]);
  const courseI = index(["course", "coursecode"]);
  const departmentI = index(["department", "dept", "homedepartment"]);
  const rows = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    rows.push({
      eid: cells[eidI] ?? "",
      studentId: sidI >= 0 ? cells[sidI] : "",
      email: emailI >= 0 ? cells[emailI] ?? "" : "",
      firstName: givenI >= 0 ? cells[givenI] ?? "" : "",
      lastName: lastI >= 0 ? cells[lastI] ?? "" : "",
      role: roleI >= 0 ? cells[roleI] : "student",
      password: passwordI >= 0 ? cells[passwordI] : "",
      programme: programmeI >= 0 ? cells[programmeI] : "",
      course: courseI >= 0 ? cells[courseI] : "",
      department: departmentI >= 0 ? cells[departmentI] : "",
    });
  }
  return rows;
}

function splitCsvLine(line: string) {
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      quoted = !quoted;
      continue;
    }
    if (ch === "," && !quoted) {
      out.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  out.push(current.trim());
  return out;
}
