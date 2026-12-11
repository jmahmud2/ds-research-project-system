/**
 * Staff archives: one academic year (Sem B then Summer), Capstone-style list, upload, export, delete.
 */
import type { Request, Response } from "express";
import { z } from "zod";
import { archiveService } from "../services/archiveService.js";
import { sendCsv, sendXlsx } from "../utils/export.js";

export async function list(_req: Request, res: Response) {
  res.json({ archives: await archiveService.list() });
}

export async function create(_req: Request, res: Response) {
  res.status(201).json({ archive: await archiveService.create() });
}

export async function importHistorical(req: Request, res: Response) {
  const input = z.object({ label: z.string().min(1), csv: z.string().min(1) }).parse(req.body);
  res.status(201).json(await archiveService.importHistorical(input.label, input.csv));
}

export async function get(req: Request, res: Response) {
  res.json({ archive: await archiveService.get(req.params.id) });
}

export async function records(req: Request, res: Response) {
  res.json({ records: await archiveService.records(req.params.id) });
}

export async function exportRecords(req: Request, res: Response) {
  const archive = await archiveService.get(req.params.id);
  const records = await archiveService.records(req.params.id);
  const { headers, rows } = archiveService.exportRows(records, archive.academicYear);
  const safe = archive.label.replace(/[^\w.-]+/g, "-");
  if (req.query.format === "xlsx") {
    await sendXlsx(res, `${safe}.xlsx`, "Archive", headers, rows);
    return;
  }
  sendCsv(res, `${safe}.csv`, headers, rows);
}

export async function remove(req: Request, res: Response) {
  res.json(await archiveService.remove(req.params.id));
}
