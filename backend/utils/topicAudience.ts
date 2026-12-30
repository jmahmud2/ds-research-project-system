/** Topics are only for groups on the same programme and its locked course. */
import { prisma } from "../database/index.js";
import { AppError } from "./errors.js";
import { assertProgrammeCoursePair, audienceMismatchMessage, fillProgrammeCourse } from "./programmeCourse.js";

/** Validate and store the programme/course pair from Programme Management. */
export async function resolveTopicAudience(programmeRaw: string, courseRaw: string) {
  const filled = await fillProgrammeCourse(programmeRaw, courseRaw);
  if (!filled.programme || !filled.course) {
    throw new AppError(400, "Choose the programme and course this topic is for.", "AUDIENCE_REQUIRED");
  }
  await assertProgrammeCoursePair(filled.programme, filled.course);
  const [prog, crs] = await Promise.all([
    prisma.studyProgramme.findUnique({ where: { name: filled.programme } }),
    prisma.studyCourse.findUnique({ where: { code: filled.course } }),
  ]);
  if (!prog) throw new AppError(400, "That programme is not in Programme Management.", "UNKNOWN_PROGRAMME");
  if (!crs) throw new AppError(400, "That course is not on Programme Management.", "UNKNOWN_COURSE");
  return { programme: prog.name, course: crs.code };
}

/** Apply is allowed only when the group’s programme and course match the topic. */
export function sameTopicAudience(
  topic: { programme: string; course: string },
  group: { programme: string; course: string },
) {
  return topic.programme.trim() === group.programme.trim() && topic.course.trim() === group.course.trim();
}

export async function wrongProgrammeMessage() {
  return audienceMismatchMessage();
}
