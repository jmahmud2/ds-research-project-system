/** Staff Programme Management: programme name, locked course, and group size. */
import type { Request, Response } from "express";
import { z } from "zod";
import { programmeService } from "../services/programmeService.js";

const programmeBody = z.object({
  name: z.string().optional(),
  courseCode: z.string(),
  groupMin: z.coerce.number().int(),
  groupMax: z.coerce.number().int(),
  retarget: z.boolean().optional(),
});

export async function list(_req: Request, res: Response) {
  res.json({ programmes: await programmeService.list() });
}

export async function create(req: Request, res: Response) {
  const body = programmeBody.extend({ name: z.string() }).parse(req.body);
  const programme = await programmeService.create(body);
  res.status(201).json({ programme });
}

export async function update(req: Request, res: Response) {
  const body = programmeBody.parse(req.body);
  const programme = await programmeService.update(Number(req.params.id), body);
  res.json({ programme });
}

export async function remove(req: Request, res: Response) {
  res.json(await programmeService.remove(Number(req.params.id)));
}
