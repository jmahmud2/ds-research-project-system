/** Each programme is locked to one course. Staff set the pair on Programme Management. */
import { prisma } from "../database/index.js";
import { AppError } from "./errors.js";

export type ProgrammeLink = {
  name: string;
  courseCode: string;
  groupMin: number;
  groupMax: number;
};

export async function loadProgrammeLinks(): Promise<ProgrammeLink[]> {
  const items = await prisma.studyProgramme.findMany({ orderBy: { name: "asc" } });
  return items.map((row) => ({
    name: row.name,
    courseCode: row.courseCode,
    groupMin: row.groupMin,
    groupMax: row.groupMax,
  }));
}

function matchProgramme(links: ProgrammeLink[], programme: string) {
  const key = programme.trim();
  return links.find((row) => row.name === key) ?? links.find((row) => row.name.toUpperCase() === key.toUpperCase());
}

function matchCourse(links: ProgrammeLink[], course: string) {
  const key = course.trim().toUpperCase();
  return links.find((row) => row.courseCode.toUpperCase() === key);
}

export function courseForProgramme(links: ProgrammeLink[], programme: string) {
  return matchProgramme(links, programme)?.courseCode ?? "";
}

export function programmeForCourse(links: ProgrammeLink[], course: string) {
  return matchCourse(links, course)?.name ?? "";
}

/** Fill the missing side of a pair from Programme Management. */
export async function fillProgrammeCourse(programmeRaw: string, courseRaw: string) {
  const links = await loadProgrammeLinks();
  let programme = programmeRaw.trim();
  let course = courseRaw.trim();
  if (programme && !course) course = courseForProgramme(links, programme);
  if (course && !programme) programme = programmeForCourse(links, course);
  return { programme, course };
}

/** Reject mixed pairs (for example MSDS with DSC6022). */
export async function assertProgrammeCoursePair(programmeRaw: string, courseRaw: string) {
  const links = await loadProgrammeLinks();
  const programme = programmeRaw.trim();
  const course = courseRaw.trim().toUpperCase();
  const byProgramme = matchProgramme(links, programme);
  const byCourse = matchCourse(links, course);
  if (byProgramme && !byProgramme.courseCode) {
    throw new AppError(
      400,
      `Set the course for ${programme} under Programme Management first.`,
      "PROGRAMME_COURSE_UNSET",
    );
  }
  if (byProgramme && course && course !== byProgramme.courseCode.toUpperCase()) {
    throw new AppError(
      400,
      `${byProgramme.name} uses ${byProgramme.courseCode}. It cannot be paired with ${courseRaw.trim() || "another course"}.`,
      "PROGRAMME_COURSE_MISMATCH",
    );
  }
  if (byCourse && programme && byCourse.name !== programme) {
    throw new AppError(
      400,
      `${byCourse.courseCode} is the ${byCourse.name} course. It cannot be paired with ${programme || "another programme"}.`,
      "PROGRAMME_COURSE_MISMATCH",
    );
  }
  if (programme && course && !byProgramme) {
    throw new AppError(400, "Choose a programme from Programme Management.", "PROGRAMME_UNKNOWN");
  }
  if (course && !byCourse) {
    throw new AppError(
      400,
      "Assign that course to a programme under Programme Management first.",
      "COURSE_UNASSIGNED",
    );
  }
}

export async function audienceMismatchMessage() {
  const links = (await loadProgrammeLinks()).filter((row) => row.courseCode);
  if (links.length === 0) {
    return "Groups can only apply for topics on their own programme and course.";
  }
  return `${links.map((row) => `${row.name} groups (${row.courseCode})`).join(", and ")} can only apply for topics on their own programme.`;
}
