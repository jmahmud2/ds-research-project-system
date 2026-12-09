/** Staff Email Templates and Email Logs. */
import type { Request, Response } from "express";
import { z } from "zod";
import { emailService } from "../services/emailService.js";
import { sessionUser } from "../utils/actor.js";
import { sendCsv, sendXlsx } from "../utils/export.js";

export async function listTemplates(_req: Request, res: Response) {
  res.json(await emailService.listTemplates());
}

export async function getTemplate(req: Request, res: Response) {
  res.json(await emailService.getTemplate(Number(req.params.id)));
}

export async function createTemplate(req: Request, res: Response) {
  const body = z.object({ name: z.string().min(1), subject: z.string(), body: z.string() }).parse(req.body);
  res.status(201).json(await emailService.createTemplate(body));
}

export async function updateTemplate(req: Request, res: Response) {
  const body = z.object({ subject: z.string().optional(), body: z.string().optional() }).parse(req.body);
  res.json(await emailService.updateTemplate(Number(req.params.id), body));
}

export async function removeTemplate(req: Request, res: Response) {
  res.json(await emailService.deleteTemplate(Number(req.params.id)));
}

export async function listLogs(req: Request, res: Response) {
  res.json(await emailService.listLogs(req.query as Record<string, unknown>));
}

export async function sendTest(req: Request, res: Response) {
  const body = z.object({ to: z.string().email().optional() }).parse(req.body ?? {});
  res.json(await emailService.sendTestMail(sessionUser(req).id, body.to));
}

export async function resend(req: Request, res: Response) {
  const body = z.object({ ids: z.array(z.number()) }).parse(req.body);
  res.json(await emailService.resendLogs(body.ids));
}

export async function clear(_req: Request, res: Response) {
  res.json(await emailService.clearLogs());
}

export async function exportLogs(req: Request, res: Response) {
  const logs = await emailService.listLogsForExport(req.query as Record<string, unknown>);
  const { headers, rows } = emailService.logExportRows(logs);
  if (req.query.format === "xlsx") {
    await sendXlsx(res, "email-logs.xlsx", "Email Log", headers, rows);
    return;
  }
  sendCsv(res, "email-logs.csv", headers, rows);
}
