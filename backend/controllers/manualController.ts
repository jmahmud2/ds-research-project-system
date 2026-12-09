/** Staff User Manual Management: list, download (previewed in the UI), and replace the three role PDFs. */
import fs from "node:fs/promises";
import type { Request, Response } from "express";
import { AppError } from "../utils/errors.js";
import { isManualAudience, listManuals, getManualFile, saveManual } from "../services/manualService.js";

export async function list(_req: Request, res: Response) {
  res.json(await listManuals());
}

export async function download(req: Request, res: Response) {
  const audience = String(req.params.audience ?? "");
  if (!isManualAudience(audience)) throw new AppError(404, "Unknown user manual.", "NOT_FOUND");
  const file = await getManualFile(audience);
  const data = await fs.readFile(file.storedPath);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${file.downloadName}"`);
  res.send(data);
}

export async function replace(req: Request, res: Response) {
  const audience = String(req.params.audience ?? "");
  if (!isManualAudience(audience)) throw new AppError(404, "Unknown user manual.", "NOT_FOUND");
  const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body ?? []);
  const headerName = req.header("x-filename") ?? "";
  const originalName = headerName ? decodeURIComponent(headerName) : `${audience}.pdf`;
  res.json(await saveManual(audience, buffer, originalName));
}
