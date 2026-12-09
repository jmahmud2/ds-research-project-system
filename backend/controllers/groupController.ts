/** Project groups. The leader creates the group by listing member EIDs. Staff can list groups that are not yet placed. */
import type { Request, Response } from "express";
import { z } from "zod";
import { groupService } from "../services/groupService.js";
import { sessionActor } from "../utils/actor.js";

export async function mine(req: Request, res: Response) {
  res.json({ group: await groupService.mine(sessionActor(req).id) });
}

export async function unplaced(_req: Request, res: Response) {
  res.json({ groups: await groupService.unplaced() });
}

export async function create(req: Request, res: Response) {
  const input = z
    .object({
      name: z.string().min(1),
      memberEids: z.array(z.string()).min(1),
    })
    .parse(req.body);
  const group = await groupService.create(sessionActor(req).id, input);
  res.status(201).json({ group });
}

export async function remove(req: Request, res: Response) {
  res.json(await groupService.remove(sessionActor(req).id, Number(req.params.id)));
}
