/**
 * Academic year, term, and Stage Management dates.
 */
import type { Request, Response } from "express";
import { z } from "zod";
import { settingsService } from "../services/settingsService.js";

export async function get(_req: Request, res: Response) {
  res.json(await settingsService.getWindows());
}

export async function setTerm(req: Request, res: Response) {
  const input = z.object({ academicYear: z.string().min(1), term: z.string().optional() }).parse(req.body);
  res.json(await settingsService.setTerm(input.academicYear, input.term));
}

export async function getStage(req: Request, res: Response) {
  res.json(await settingsService.getStage(Number(req.params.id)));
}

export async function updateStage(req: Request, res: Response) {
  const input = z
    .object({
      description: z.string().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    })
    .parse(req.body);
  res.json(await settingsService.updateStage(Number(req.params.id), input));
}

export async function enableRound(req: Request, res: Response) {
  const input = z.object({ round: z.coerce.number().int() }).parse(req.body);
  res.json(await settingsService.enableRound(input.round));
}

export async function startRound(req: Request, res: Response) {
  const input = z.object({ round: z.coerce.number().int() }).parse(req.body);
  res.json(await settingsService.startRound(input.round));
}

export async function enableAnotherRound(_req: Request, res: Response) {
  res.json(await settingsService.enableAnotherRound());
}

export async function startAnotherRound(_req: Request, res: Response) {
  res.json(await settingsService.startAnotherRound());
}

export async function endSession(_req: Request, res: Response) {
  res.json(await settingsService.endSession());
}
