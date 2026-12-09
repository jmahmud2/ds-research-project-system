/** Group applications: students apply, professors decide, staff list and record a leftover placement. */
import type { Request, Response } from "express";
import { z } from "zod";
import { applicationService } from "../services/applicationService.js";
import { sessionActor } from "../utils/actor.js";
import { sendCsv, sendXlsx } from "../utils/export.js";

export async function mine(req: Request, res: Response) {
  res.json({ applications: await applicationService.forGroup(sessionActor(req).id) });
}

export async function apply(req: Request, res: Response) {
  const input = z.object({ topicId: z.coerce.number().int() }).parse(req.body);
  const application = await applicationService.apply(sessionActor(req).id, input.topicId);
  res.status(201).json({ application });
}

export async function withdraw(req: Request, res: Response) {
  res.json(await applicationService.withdraw(sessionActor(req).id, Number(req.params.id)));
}

export async function inbox(req: Request, res: Response) {
  res.json({ applications: await applicationService.forTeacher(sessionActor(req).id, "pending") });
}

export async function accepted(req: Request, res: Response) {
  res.json({ applications: await applicationService.forTeacher(sessionActor(req).id, "accepted") });
}

export async function rejected(req: Request, res: Response) {
  res.json({ applications: await applicationService.forTeacher(sessionActor(req).id, "rejected") });
}

export async function accept(req: Request, res: Response) {
  const application = await applicationService.accept(sessionActor(req).id, Number(req.params.id));
  res.json({ application });
}

export async function reject(req: Request, res: Response) {
  const application = await applicationService.reject(sessionActor(req).id, Number(req.params.id));
  res.json({ application });
}

export async function reaccept(req: Request, res: Response) {
  const application = await applicationService.reaccept(sessionActor(req).id, Number(req.params.id));
  res.json({ application });
}

export async function exportAccepted(req: Request, res: Response) {
  const applications = await applicationService.forTeacher(sessionActor(req).id, "accepted");
  const { headers, rows } = applicationService.exportRows(applications);
  if (req.query.format === "xlsx") {
    await sendXlsx(res, "accepted-groups.xlsx", "Accepted", headers, rows);
    return;
  }
  sendCsv(res, "accepted-groups.csv", headers, rows);
}

export async function staffList(_req: Request, res: Response) {
  res.json({ applications: await applicationService.staffList() });
}

export async function acceptedAll(_req: Request, res: Response) {
  res.json({ applications: await applicationService.acceptedAll() });
}

export async function exportAcceptedAll(req: Request, res: Response) {
  const applications = await applicationService.acceptedAll();
  const { headers, rows } = applicationService.exportRows(applications);
  if (req.query.format === "xlsx") {
    await sendXlsx(res, "accepted-groups.xlsx", "Accepted", headers, rows);
    return;
  }
  sendCsv(res, "accepted-groups.csv", headers, rows);
}

export async function staffPlace(req: Request, res: Response) {
  const input = z.object({ groupId: z.coerce.number().int(), topicId: z.coerce.number().int() }).parse(req.body);
  const application = await applicationService.staffPlace(input.groupId, input.topicId);
  res.status(201).json({ application });
}
