/** Master's programmes from Programme Management, each locked to one course and a group size. */
export type StudyProgramme = {
  id: number;
  name: string;
  courseCode: string;
  groupMin: number;
  groupMax: number;
};

export function findProgramme(programmes: StudyProgramme[], name: string | null | undefined) {
  if (!name) return programmes[0];
  return programmes.find((row) => row.name === name) ?? programmes[0];
}

export function groupSizeLabel(row: Pick<StudyProgramme, "groupMin" | "groupMax">) {
  if (row.groupMin === row.groupMax) return `exactly ${row.groupMin}`;
  return `${row.groupMin} to ${row.groupMax}`;
}
