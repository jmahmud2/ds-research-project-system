/**
 * Faculty topics. Staff see every topic. Professors see and edit their own. Students see visible topics while applications are open.
 */
import type { Request, Response } from "express";
import { z } from "zod";
import { settingsService } from "../services/settingsService.js";
import { topicService } from "../services/topicService.js";
import { sessionActor } from "../utils/actor.js";

const topicBody = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  remarks: z.string().optional().nullable(),
  groupQuota: z.coerce.number().int().min(1),
  visibleToStudents: z.boolean().optional(),
});

export async function list(req: Request, res: Response) {
  const actor = sessionActor(req);
  if (actor.role === "staff") {
    res.json({ topics: await topicService.list({}) });
    return;
  }
  if (actor.role === "teacher") {
    res.json({ topics: await topicService.list({ ownerId: actor.id }) });
    return;
  }
  const applicationsOpen = await settingsService.applicationsOpen();
  const topics = applicationsOpen ? await topicService.list({ visibleOnly: true }) : [];
  res.json({ topics, applicationsOpen });
}

export async function create(req: Request, res: Response) {
  const topic = await topicService.create(sessionActor(req).id, topicBody.parse(req.body));
  res.status(201).json({ topic });
}

export async function update(req: Request, res: Response) {
  const topic = await topicService.update(sessionActor(req).id, Number(req.params.id), topicBody.partial().parse(req.body));
  res.json({ topic });
}

export async function remove(req: Request, res: Response) {
  res.json(await topicService.remove(sessionActor(req).id, Number(req.params.id)));
}
