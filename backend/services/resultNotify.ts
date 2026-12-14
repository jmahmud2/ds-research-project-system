/**
 * After the professor accept/reject end date, students are emailed once with the outcome.
 * Decisions during the window are stored in the UI only; mail waits until that calendar day has passed.
 */
import { prisma } from "../database/index.js";
import { logger } from "../utils/logger.js";
import { isStageEnded, StageCode } from "../utils/stages.js";
import { applicationService } from "./applicationService.js";

export const MAILED_RESULTS_KEY = "mailed.selectResults";

export async function maybeMailSelectResults() {
  const stage = await prisma.stage.findUnique({ where: { code: StageCode.TEACHER_SELECT } });
  if (!stage || !isStageEnded(stage)) return;
  const mailed = await prisma.setting.findUnique({ where: { key: MAILED_RESULTS_KEY } });
  if (mailed?.value === "true") return;
  await prisma.setting.upsert({
    where: { key: MAILED_RESULTS_KEY },
    create: { key: MAILED_RESULTS_KEY, value: "true" },
    update: { value: "true" },
  });
  try {
    const result = await applicationService.mailOutcomesAfterSelectDeadline();
    logger.info("mail", "Application results emailed after accept/reject deadline", result);
  } catch (error) {
    await prisma.setting.deleteMany({ where: { key: MAILED_RESULTS_KEY } });
    logger.error("mail", "Could not email application results after the deadline", {}, error);
  }
}
