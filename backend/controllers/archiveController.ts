/** Staff archives: snapshot the closed term, then list, export, or delete that snapshot. */
import type { Request, Response } from "express";
import { archiveService } from "../services/archiveService.js";
import { sendCsv, sendXlsx } from "../utils/export.js";

export async function list(_req: Request, res: Response) {
  res.json({ archives: await archiveService.list() });
}

export async function create(_req: Request, res: Response) {
  res.status(201).json({ archive: await archiveService.create() });
}

export async function get(req: Request, res: Response) {
  res.json({ archive: await archiveService.get(Number(req.params.id)) });
}

export async function records(req: Request, res: Response) {
  res.json({ records: await archiveService.records(Number(req.params.id)) });
}

export async function exportRecords(req: Request, res: Response) {
  const archive = await archiveService.get(Number(req.params.id));
  const records = await archiveService.records(archive.id);
  const { headers, rows } = archiveService.exportRows(records, archive.academicYear, archive.termLabel);
  const safe = archive.label.replace(/[^\w.-]+/g, "-");
  if (req.query.format === "xlsx") {
    await sendXlsx(res, `${safe}.xlsx`, "Archive", headers, rows);
    return;
  }
  sendCsv(res, `${safe}.csv`, headers, rows);
}

export async function remove(req: Request, res: Response) {
  res.json(await archiveService.remove(Number(req.params.id)));
}
