/** Group size is stored on StudyProgramme, looked up by the course locked to that programme. */
import { AppError } from "./errors.js";
import { loadProgrammeLinks } from "./programmeCourse.js";

/** Group size comes from Programme Management for the course locked to that programme. */
export async function groupBounds(course: string): Promise<{ min: number; max: number }> {
  const code = course.trim().toUpperCase();
  const links = await loadProgrammeLinks();
  const row = links.find((item) => item.courseCode.toUpperCase() === code);
  if (!row) {
    throw new AppError(
      400,
      "Groups can be formed only for a course that is assigned to a programme under Programme Management.",
      "COURSE_GROUP_SIZE",
    );
  }
  return { min: row.groupMin, max: row.groupMax };
}

export async function groupSizeHint(course: string) {
  const code = course.trim().toUpperCase();
  const links = await loadProgrammeLinks();
  const row = links.find((item) => item.courseCode.toUpperCase() === code);
  if (!row) {
    return "Ask staff to set your programme’s course under Programme Management before you form a group.";
  }
  if (row.groupMin === row.groupMax) {
    return `${row.courseCode} groups have exactly ${row.groupMin} students.`;
  }
  return `${row.courseCode} groups have ${row.groupMin} to ${row.groupMax} students.`;
}
