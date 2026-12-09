import type { Term } from "@prisma/client";

/** Research project runs in Sem B or Summer only (Naomi: DSC6002 Sem B or Summer; DSC6022 Sem B). */
export const TERMS = ["SEM_B", "SUMMER"] as const;

export const TERM_LABELS: Record<Term, string> = {
  SEM_A: "Sem A",
  SEM_B: "Sem B",
  SUMMER: "Summer",
};

export function termLabel(code: Term | null | undefined) {
  if (!code) return "";
  return TERM_LABELS[code];
}

/** CityU academic year. Stored 2026-27; shown 2026 - 2027. */
export function parseAcademicYear(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  const match = raw.match(/^(\d{4})\s*[-–—]\s*(\d{2}|\d{4})$/);
  if (!match) return null;
  const start = Number(match[1]);
  const endRaw = match[2];
  const end = endRaw.length === 2 ? Number(endRaw) : Number(endRaw) % 100;
  if (end !== (start + 1) % 100) return null;
  return `${start}-${String(start + 1).slice(-2)}`;
}

export function formatAcademicYear(value: unknown) {
  const parsed = parseAcademicYear(value);
  if (!parsed) return String(value ?? "").trim();
  const start = Number(parsed.slice(0, 4));
  return `${start} - ${start + 1}`;
}

export function parseTerm(value: unknown): Term | null {
  const raw = String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[_–—]/g, " ")
    .replace(/\s+/g, " ");
  if (!raw) return null;
  if (raw === "SEM A" || raw === "SEMESTER A" || raw === "A") return null;
  if (raw === "SEM B" || raw === "SEMESTER B" || raw === "B") return "SEM_B";
  if (raw === "SUMMER") return "SUMMER";
  return null;
}
