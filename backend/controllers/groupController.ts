/** Project groups. The leader enters every member’s EID, SID, surname, given names, and email. Staff can list groups that are not yet placed and assign official group numbers. */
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

export async function setNumber(req: Request, res: Response) {
  const input = z.object({ groupNumber: z.string() }).parse(req.body);
  const group = await groupService.setNumber(Number(req.params.id), input.groupNumber);
  res.json({ group });
}

export async function create(req: Request, res: Response) {
  const input = z
    .object({
      name: z.string().min(1),
      members: z
        .array(
          z.object({
            eid: z.string().min(1),
            studentId: z.string().min(1),
            givenNames: z.string().min(1),
            surname: z.string().min(1),
            email: z.string().min(1),
          }),
        )
        .min(1),
    })
    .parse(req.body);
  const group = await groupService.create(sessionActor(req).id, input);
  res.status(201).json({ group });
}

export async function remove(req: Request, res: Response) {
  res.json(await groupService.remove(sessionActor(req).id, Number(req.params.id)));
}

export async function invites(req: Request, res: Response) {
  res.json({ invites: await groupService.pendingInvites(sessionActor(req).id) });
}

export async function acceptInvite(req: Request, res: Response) {
  res.json(await groupService.respondToInvite(sessionActor(req).id, Number(req.params.id), true));
}

export async function declineInvite(req: Request, res: Response) {
  res.json(await groupService.respondToInvite(sessionActor(req).id, Number(req.params.id), false));
}
