/**
 * Staff archives: one academic year (Sem B then Summer), Capstone-style list, upload, export, delete.
 */
import type { Request, Response } from "express";
import { archiveService } from "../services/archiveService.js";
import { sendTable } from "../utils/export.js";
import { spreadsheetTextFromUpload } from "../utils/spreadsheet.js";
import { AppError } from "../utils/errors.js";

export async function list(_req: Request, res: Response) {
  res.json({ archives: await archiveService.list() });
}

export async function create(_req: Request, res: Response) {
  res.status(201).json({ archive: await archiveService.create() });
}

export async function undo(req: Request, res: Response) {
  res.json(await archiveService.undo(Number(req.params.id)));
}

export async function importHistorical(req: Request, res: Response) {
  const label = String(req.body?.label ?? "").trim();
  if (!label) throw new AppError(400, "Enter the academic year.", "BAD_YEAR");
  const csv = await spreadsheetTextFromUpload(req.file, typeof req.body?.csv === "string" ? req.body.csv : "");
  res.status(201).json(await archiveService.importHistorical(label, csv));
}

export async function get(req: Request, res: Response) {
  res.json({ archive: await archiveService.get(String(req.params.id)) });
}

export async function records(req: Request, res: Response) {
  res.json({ records: await archiveService.records(String(req.params.id)) });
}

export async function exportRecords(req: Request, res: Response) {
  const id = String(req.params.id);
  const archive = await archiveService.get(id);
  const records = await archiveService.records(id);
  const { headers, rows } = archiveService.exportRows(records, archive.academicYear);
  const safe = archive.label.replace(/[^\w.-]+/g, "-");
  await sendTable(res, req.query.format, safe, "Archive", headers, rows);
}

export async function remove(req: Request, res: Response) {
  res.json(await archiveService.remove(String(req.params.id)));
}
