import type { Term } from "@prisma/client";
import { AppError } from "./errors.js";

/** Research project runs Sem B, then Summer. Staff cannot skip or reverse that order. */
export const TERMS = ["SEM_B", "SUMMER"] as const;

export type ResearchTerm = (typeof TERMS)[number];

/** First term that is not yet archived for a year. Null means Sem B and Summer are both done. */
export function nextTerm(archived: Array<Term | string | null | undefined>): ResearchTerm | null {
  const done = new Set(archived.filter(Boolean));
  if (!done.has("SEM_B")) return "SEM_B";
  if (!done.has("SUMMER")) return "SUMMER";
  return null;
}

export function termSummary(archived: Array<Term | string | null | undefined>) {
  return TERMS.filter((code) => archived.includes(code)).map((code) => TERM_LABELS[code]).join(", ");
}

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
  if (raw === "SEM B" || raw === "SEMESTER B" || raw === "B" || raw === "SEMB") return "SEM_B";
  if (raw === "SUMMER") return "SUMMER";
  return null;
}

/**
 * Stamp a student with the live term. A Sem B student cannot be added during Summer
 * (and the reverse), so the two offerings are not allocated together.
 */
export function studentTermForCycle(raw: unknown, live: Term | null, yearReady: boolean, existing?: Term | null): Term {
  if (!yearReady || !live || live === "SEM_A") {
    throw new AppError(
      400,
      "Set the academic year on Stage Management before adding students. The live term is Sem B, then Summer.",
      "YEAR_REQUIRED",
    );
  }
  const parsed = parseTerm(raw);
  if (existing && existing !== live) {
    if (!parsed || parsed === existing) return existing;
    throw new AppError(
      400,
      `This student is on ${termLabel(existing)}. Do not move them onto ${termLabel(parsed)} while ${termLabel(live)} is the live term.`,
      "WRONG_TERM",
    );
  }
  if (!parsed || parsed === live) return live;
  throw new AppError(
    400,
    `Add ${termLabel(parsed)} students only when that term is live. The live term is ${termLabel(live)}, so they would otherwise be allocated to the wrong offering.`,
    "WRONG_TERM",
  );
}
