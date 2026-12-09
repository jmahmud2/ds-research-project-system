/** Display rule: LAST First, no comma. */
export function normalizeLastName(value: string | null | undefined) {
  return (value ?? "").trim().toUpperCase();
}

export function personDisplayName(firstName: string, lastName: string) {
  return `${normalizeLastName(lastName)} ${firstName}`.trim();
}

export function teacherDisplayName(firstName: string, lastName: string) {
  return `Professor ${personDisplayName(firstName, lastName)}`;
}
