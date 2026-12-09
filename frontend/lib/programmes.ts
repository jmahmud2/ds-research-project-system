/** Master's programme names from Programme Management. Independent of course codes. */
export type StudyProgramme = {
  id: number;
  name: string;
};

export function findProgramme(programmes: StudyProgramme[], name: string | null | undefined) {
  if (!name) return programmes[0];
  return programmes.find((row) => row.name === name) ?? programmes[0];
}
