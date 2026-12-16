/**
 * After the professor accept/reject end date for the started round, students are emailed once.
 * Decisions during the window are stored in the UI only; mail waits until that calendar day has passed.
 */
import { prisma } from "../database/index.js";
import { logger } from "../utils/logger.js";
import { isStageEnded, StageCode } from "../utils/stages.js";
import { applicationService } from "./applicationService.js";
import { settingsService } from "./settingsService.js";

export const MAILED_RESULTS_KEY = "mailed.selectResults";

export async function maybeMailSelectResults() {
  const startedRound = await settingsService.getStartedRound();
  if (startedRound < 1) return;
  const stage = await prisma.stage.findUnique({
    where: { round_code: { round: startedRound, code: StageCode.TEACHER_SELECT } },
  });
  if (!stage || !isStageEnded(stage)) return;
  const key = `${MAILED_RESULTS_KEY}.${startedRound}`;
  const mailed = await prisma.setting.findUnique({ where: { key } });
  if (mailed?.value === "true") return;
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: "true" },
    update: { value: "true" },
  });
  try {
    const result = await applicationService.mailOutcomesAfterSelectDeadline(startedRound);
    logger.info("mail", "Application results emailed after accept/reject deadline", result);
  } catch (error) {
    await prisma.setting.deleteMany({ where: { key } });
    logger.error("mail", "Could not email application results after the deadline", {}, error);
  }
}
