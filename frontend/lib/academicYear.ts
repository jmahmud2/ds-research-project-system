/** Stored as 2026-27. Shown as 2026 - 2027. CityU year starts in September. */

export function currentAcademicYear(at = new Date()) {
  const month = at.getMonth() + 1;
  const year = at.getFullYear();
  const start = month >= 9 ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

export function formatAcademicYear(value: string | null | undefined) {
  const raw = String(value ?? "").trim();
  const match = raw.match(/^(\d{4})\s*[-–—]\s*(\d{2}|\d{4})$/);
  if (!match) return raw;
  const start = Number(match[1]);
  return `${start} - ${start + 1}`;
}

export function academicYearOptions(selected?: string) {
  const currentStart = Number(currentAcademicYear().slice(0, 4));
  const starts = new Set<number>();
  for (let year = currentStart - 3; year <= currentStart + 4; year += 1) starts.add(year);
  const selectedStart = Number(String(selected ?? "").slice(0, 4));
  if (Number.isFinite(selectedStart) && selectedStart >= 2000) starts.add(selectedStart);
  return [...starts]
    .sort((a, b) => a - b)
    .map((start) => ({
      value: `${start}-${String(start + 1).slice(-2)}`,
      label: `${start} - ${start + 1}`,
    }));
}
