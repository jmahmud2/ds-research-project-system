/**
 * Academic year, term, and the two windows (topic collection and applications).
 */
import type { Request, Response } from "express";
import { z } from "zod";
import { settingsService } from "../services/settingsService.js";

export async function get(_req: Request, res: Response) {
  res.json(await settingsService.getWindows());
}

export async function setTerm(req: Request, res: Response) {
  const input = z.object({ academicYear: z.string().min(1), term: z.string().min(1) }).parse(req.body);
  res.json(await settingsService.setTerm(input.academicYear, input.term));
}

export async function setTopics(req: Request, res: Response) {
  const input = z.object({ open: z.boolean() }).parse(req.body);
  res.json(await settingsService.setTopicsOpen(input.open));
}

export async function setApplications(req: Request, res: Response) {
  const input = z.object({ open: z.boolean() }).parse(req.body);
  res.json(await settingsService.setApplicationsOpen(input.open));
}
