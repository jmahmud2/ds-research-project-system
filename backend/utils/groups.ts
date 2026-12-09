import { AppError } from "./errors.js";

/** DSC6002 is exactly 5. DSC6022 is 4 or 5. Other course codes cannot form a group. */
export function groupBounds(course: string): { min: number; max: number } {
  const code = course.trim().toUpperCase();
  if (code === "DSC6002") return { min: 5, max: 5 };
  if (code === "DSC6022") return { min: 4, max: 5 };
  throw new AppError(
    400,
    "Groups can be formed for DSC6002 (exactly 5 students) or DSC6022 (4 or 5 students).",
    "COURSE_GROUP_SIZE",
  );
}

export function groupSizeHint(course: string) {
  const code = course.trim().toUpperCase();
  if (code === "DSC6002") return "DSC6002 groups have exactly 5 students.";
  if (code === "DSC6022") return "DSC6022 groups have 4 or 5 students.";
  return "Set the student’s course to DSC6002 or DSC6022 before they form a group.";
}
