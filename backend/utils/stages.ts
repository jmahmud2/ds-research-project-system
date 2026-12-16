/** Catalogue stages per allocation round, like Capstone. Open/closed is by calendar day in local time. */
import { AppError } from "./errors.js";

export const TOTAL_ROUNDS = 3;

export const StageCode = {
  TEACHER_ENTER_TOPICS: "teacher_enter_topics",
  STUDENT_APPLY: "student_apply",
  TEACHER_SELECT: "teacher_select",
} as const;

export const STAGE_TEMPLATES = [
  { code: StageCode.TEACHER_ENTER_TOPICS, description: "Professors enter research project topics", sortOrder: 1 },
  { code: StageCode.STUDENT_APPLY, description: "Students form groups and apply to a topic", sortOrder: 2 },
  { code: StageCode.TEACHER_SELECT, description: "Professors accept or reject groups", sortOrder: 3 },
] as const;

export const CATALOG_STAGE_CODES = STAGE_TEMPLATES.map((item) => item.code);

/** Round 1 includes topic entry. Later rounds are apply + select only. */
export function stagesForRound(round: number) {
  if (round <= 1) return [...STAGE_TEMPLATES];
  return STAGE_TEMPLATES.filter((item) => item.code !== StageCode.TEACHER_ENTER_TOPICS);
}

export function catalogCodesForRound(round: number) {
  return stagesForRound(round).map((item) => item.code);
}

function localYmd(date: Date) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** A 9/12–9/12 window is open all of that local day. */
export function isStageOpenOn(stage: { startDate: Date | null; endDate: Date | null }, now = new Date()) {
  if (!stage.startDate || !stage.endDate) return false;
  const today = localYmd(now);
  return localYmd(stage.startDate) <= today && today <= localYmd(stage.endDate);
}

/** True from the local calendar day after the end date. Professors can still decide on the end date itself. */
export function isStageEnded(stage: { endDate: Date | null }, now = new Date()) {
  if (!stage.endDate) return false;
  return localYmd(now) > localYmd(stage.endDate);
}

export function isStageDateOver(endDate: Date, now = new Date()) {
  return localYmd(now) > localYmd(endDate);
}

export function parseDateInput(value: string, boundary: "start" | "end") {
  const [year, month, day] = String(value ?? "").split("-").map(Number);
  if (!year || !month || !day) {
    throw new AppError(400, "Date looks like 2026-12-09.", "BAD_DATE");
  }
  if (boundary === "end") return new Date(year, month - 1, day, 23, 59, 59, 999);
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}
