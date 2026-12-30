/** Each programme is locked to one course. The live pairs come from Programme Management. */
export type ProgrammeLink = { name: string; courseCode: string };

export function courseForProgramme(programme: string, programmes: ProgrammeLink[]) {
  const key = programme.trim();
  return programmes.find((row) => row.name === key)?.courseCode ?? "";
}

export function programmeForCourse(course: string, programmes: ProgrammeLink[]) {
  const key = course.trim().toUpperCase();
  return programmes.find((row) => row.courseCode.toUpperCase() === key)?.name ?? "";
}

/** Changing programme always fills its locked course. Do not filter the programme list by the current course. */
export function syncProgrammeCourse(
  field: "programme" | "course",
  value: string,
  current: { programme: string; course: string },
  programmes: ProgrammeLink[],
) {
  if (field === "programme") {
    return { programme: value, course: courseForProgramme(value, programmes) || current.course };
  }
  return { course: value, programme: programmeForCourse(value, programmes) || current.programme };
}

export function coursesForProgramme(programme: string, all: { code: string }[], programmes: ProgrammeLink[]) {
  const locked = courseForProgramme(programme, programmes);
  if (locked) return all.filter((row) => row.code === locked);
  if (!programme.trim()) return all;
  const taken = new Set(programmes.map((row) => row.courseCode).filter(Boolean));
  return all.filter((row) => !taken.has(row.code));
}

export function programmesForCourse(course: string, programmes: ProgrammeLink[]) {
  const locked = programmeForCourse(course, programmes);
  if (locked) return programmes.filter((row) => row.name === locked);
  if (!course.trim()) return programmes;
  return programmes.filter((row) => !row.courseCode);
}
