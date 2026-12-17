/** Course codes used by Programme Management. Staff edit them on that page, not here. */
import type { Request, Response } from "express";
import { z } from "zod";
import { courseService } from "../services/courseService.js";

export async function list(_req: Request, res: Response) {
  res.json({ courses: await courseService.list() });
}

export async function create(req: Request, res: Response) {
  const body = z.object({ code: z.string() }).parse(req.body);
  const course = await courseService.create(body.code);
  res.status(201).json({ course });
}

export async function remove(req: Request, res: Response) {
  res.json(await courseService.remove(Number(req.params.id)));
}
