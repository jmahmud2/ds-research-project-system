/** Staff Participating Departments catalog. */
import type { Request, Response } from "express";
import { z } from "zod";
import { departmentService } from "../services/departmentService.js";

export async function list(_req: Request, res: Response) {
  res.json({ departments: await departmentService.list() });
}

export async function create(req: Request, res: Response) {
  const body = z.object({ name: z.string() }).parse(req.body);
  const department = await departmentService.create(body.name);
  res.status(201).json({ department });
}

export async function remove(req: Request, res: Response) {
  res.json(await departmentService.remove(Number(req.params.id)));
}
