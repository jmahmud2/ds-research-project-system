/** Display rule: LAST First, no comma. Professors are prefixed with “Professor”. */
export function normalizeLastName(value: string | null | undefined) {
  return (value ?? "").trim().toUpperCase();
}

export function personDisplayName(firstName: string, lastName: string) {
  return `${normalizeLastName(lastName)} ${firstName}`.trim();
}

export function teacherDisplayName(firstName: string, lastName: string) {
  return `Professor ${personDisplayName(firstName, lastName)}`;
}

export function roleLabel(role: string) {
  if (role === "teacher") return "Professor";
  if (role === "staff") return "Staff";
  if (role === "student") return "Student";
  return role;
}
