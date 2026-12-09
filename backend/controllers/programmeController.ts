/** Staff Programme Management: master’s programme names (not hardcoded). */
import type { Request, Response } from "express";
import { z } from "zod";
import { programmeService } from "../services/programmeService.js";

export async function list(_req: Request, res: Response) {
  res.json({ programmes: await programmeService.list() });
}

export async function create(req: Request, res: Response) {
  const body = z.object({ name: z.string() }).parse(req.body);
  const programme = await programmeService.create(body.name);
  res.status(201).json({ programme });
}

export async function remove(req: Request, res: Response) {
  res.json(await programmeService.remove(Number(req.params.id)));
}
