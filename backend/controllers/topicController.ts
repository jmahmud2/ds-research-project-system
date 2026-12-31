/**
 * Faculty topics. Staff see every topic and can add one for a professor. Professors see and edit their own.
 * Students see visible topics for their own programme (MSDS or MSAIFS) while applications are open.
 */
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database/index.js";
import { quotaService } from "../services/quotaService.js";
import { settingsService } from "../services/settingsService.js";
import { topicService } from "../services/topicService.js";
import { sessionActor } from "../utils/actor.js";
import { sendTable } from "../utils/export.js";
import { spreadsheetTextFromUpload } from "../utils/spreadsheet.js";

const topicBody = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  remarks: z.string().optional().nullable(),
  groupQuota: z.coerce.number().int().min(1),
  visibleToStudents: z.boolean().optional(),
  ownerEid: z.string().min(1).optional(),
  programme: z.string().min(1),
  course: z.string().min(1),
});

export async function addWindow(req: Request, res: Response) {
  const actor = sessionActor(req);
  const datesOpen = await settingsService.topicsOpen();
  if (!datesOpen) {
    res.json({ allowed: false, reason: "Professors can add topics while the topic-entry stage is open." });
    return;
  }
  if (!(await quotaService.isTeacherActive(actor.id))) {
    res.json({ allowed: false, reason: "Your status is inactive for this year, so you cannot add topics." });
    return;
  }
  res.json({ allowed: true });
}

export async function get(req: Request, res: Response) {
  const topic = await topicService.get(sessionActor(req), Number(req.params.id));
  res.json({ topic });
}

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
  const membership = await prisma.groupMember.findUnique({ where: { userId: actor.id } });
  const student = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { programme: true, course: true },
  });
  const group = membership
    ? await prisma.groupMember.findMany({ where: { groupId: membership.groupId }, select: { userId: true } })
    : [];
  const topics = applicationsOpen
    ? await topicService.list({
        visibleOnly: true,
        studentIds: group.length ? group.map((row) => row.userId) : [actor.id],
        programme: student?.programme,
        course: student?.course,
      })
    : [];
  res.json({ topics, applicationsOpen });
}

export async function create(req: Request, res: Response) {
  const topic = await topicService.create(sessionActor(req), topicBody.parse(req.body));
  res.status(201).json({ topic });
}

export async function update(req: Request, res: Response) {
  const topic = await topicService.update(sessionActor(req), Number(req.params.id), topicBody.partial().parse(req.body));
  res.json({ topic });
}

export async function remove(req: Request, res: Response) {
  res.json(await topicService.remove(sessionActor(req), Number(req.params.id)));
}

export async function removeMany(req: Request, res: Response) {
  const input = z.object({ ids: z.array(z.coerce.number().int()) }).parse(req.body);
  res.json(await topicService.removeMany(sessionActor(req), input.ids));
}

export async function setVisibility(req: Request, res: Response) {
  const input = z.object({ ids: z.array(z.coerce.number().int()), visible: z.boolean() }).parse(req.body);
  res.json(await topicService.setVisibility(input.ids, input.visible));
}

export async function importTopics(req: Request, res: Response) {
  const text = await spreadsheetTextFromUpload(req.file, typeof req.body?.csv === "string" ? req.body.csv : "");
  res.json(await topicService.importCsv(sessionActor(req), text));
}

export async function exportTopics(req: Request, res: Response) {
  const actor = sessionActor(req);
  const topics = await topicService.list(actor.role === "teacher" ? { ownerId: actor.id } : {});
  const { headers, rows } = topicService.exportRows(topics);
  await sendTable(res, req.query.format, "topics", "Topics", headers, rows);
}
