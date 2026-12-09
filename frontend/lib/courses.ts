/** Research-project course codes from Course Management. Independent of programme names. */
export type StudyCourse = {
  id: number;
  code: string;
};

export function findCourse(courses: StudyCourse[], code: string | null | undefined) {
  if (!code) return courses[0];
  return courses.find((row) => row.code === code) ?? courses[0];
}
