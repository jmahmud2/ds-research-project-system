/** Staff Supervision Quota screen and the professor group-quota budget used on topic forms. */
import type { Request, Response } from "express";
import { z } from "zod";
import { quotaService } from "../services/quotaService.js";
import { sessionActor } from "../utils/actor.js";
import { AppError } from "../utils/errors.js";

const saveSchema = z.object({
  allocations: z
    .array(
      z.object({
        teacherId: z.number().int().positive(),
        allocated: z.number().int().min(0),
        status: z.enum(["active", "inactive"]).optional(),
      }),
    )
    .min(1),
});

function topicIdFromQuery(query: Request["query"]) {
  const raw = typeof query.topicId === "string" ? Number(query.topicId) : NaN;
  return Number.isInteger(raw) && raw > 0 ? raw : undefined;
}

export async function listQuotas(req: Request, res: Response) {
  const actor = sessionActor(req);
  const eid = typeof req.query.eid === "string" ? req.query.eid.trim() : "";
  if (eid) {
    if (actor.role === "teacher" && actor.eid !== eid) {
      throw new AppError(403, "You can only view your own supervision quota", "FORBIDDEN");
    }
    res.json(await quotaService.getQuotaByEid(eid, topicIdFromQuery(req.query)));
    return;
  }
  res.json(await quotaService.listTeacherQuotas(actor));
}

export async function myQuota(req: Request, res: Response) {
  const actor = sessionActor(req);
  res.json({
    teacherId: actor.id,
    eid: actor.eid,
    ...(await quotaService.budgetForTeacher(actor.id, topicIdFromQuery(req.query))),
  });
}

export async function saveQuotas(req: Request, res: Response) {
  const input = saveSchema.parse(req.body);
  res.json(await quotaService.saveTeacherQuotas(input.allocations));
}
