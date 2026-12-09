/**
 * One live academic year and one term (Sem A, Sem B, or Summer).
 * Topic collection and applications are separate windows. Both start closed.
 * Opening applications emails students. Archiving the term resets the year and closes both windows.
 */
import type { Term } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { parseAcademicYear, parseTerm, termLabel } from "../utils/term.js";
import { TemplateName } from "../utils/templateNames.js";
import { notifyUser } from "./notify.js";

const YEAR_KEY = "cycle.academicYear";
const TERM_KEY = "cycle.term";
const TOPICS_KEY = "window.topics";
const APPLICATIONS_KEY = "window.applications";

async function ensureKeys() {
  for (const key of [TOPICS_KEY, APPLICATIONS_KEY]) {
    await prisma.setting.upsert({
      where: { key },
      create: { key, value: "false" },
      update: {},
    });
  }
}

async function readFlag(key: string) {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value === "true";
}

async function writeFlag(key: string, open: boolean) {
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: open ? "true" : "false" },
    update: { value: open ? "true" : "false" },
  });
}

export type WindowSnapshot = {
  academicYear: string;
  term: Term | null;
  termLabel: string;
  yearReady: boolean;
  topicsOpen: boolean;
  applicationsOpen: boolean;
  pendingCount: number;
  acceptedCount: number;
  canArchive: boolean;
  hint: string;
};

export const settingsService = {
  async resetLiveTerm() {
    await prisma.setting.deleteMany({ where: { key: { in: [YEAR_KEY, TERM_KEY] } } });
    await writeFlag(TOPICS_KEY, false);
    await writeFlag(APPLICATIONS_KEY, false);
  },

  async getWindows(): Promise<WindowSnapshot> {
    await ensureKeys();
    const yearRow = await prisma.setting.findUnique({ where: { key: YEAR_KEY } });
    const termRow = await prisma.setting.findUnique({ where: { key: TERM_KEY } });
    const academicYear = parseAcademicYear(yearRow?.value) ?? "";
    const term = parseTerm(termRow?.value);
    const yearReady = Boolean(academicYear && term);
    const topicsOpen = yearReady && (await readFlag(TOPICS_KEY));
    const applicationsOpen = yearReady && (await readFlag(APPLICATIONS_KEY));
    const [pendingCount, acceptedCount] = await Promise.all([
      prisma.application.count({ where: { status: "pending" } }),
      prisma.application.count({ where: { status: "accepted" } }),
    ]);
    let hint = "Set the academic year and term. Both windows stay closed until you open them.";
    if (yearReady && (topicsOpen || applicationsOpen)) {
      const openBits = [topicsOpen ? "topic collection" : "", applicationsOpen ? "applications" : ""].filter(Boolean);
      hint = `${academicYear} ${termLabel(term)}: ${openBits.join(" and ")} open. Close both before you archive this term.`;
    } else if (yearReady) {
      hint = `${academicYear} ${termLabel(term)}. Topic collection and applications are closed. You can archive this term, including when no group was placed.`;
    }
    return {
      academicYear,
      term,
      termLabel: termLabel(term),
      yearReady,
      topicsOpen,
      applicationsOpen,
      pendingCount,
      acceptedCount,
      canArchive: yearReady && !topicsOpen && !applicationsOpen,
      hint,
    };
  },

  async topicsOpen() {
    const windows = await this.getWindows();
    return windows.topicsOpen;
  },

  async applicationsOpen() {
    const windows = await this.getWindows();
    return windows.applicationsOpen;
  },

  async setTerm(academicYearRaw: unknown, termRaw: unknown) {
    const year = parseAcademicYear(academicYearRaw);
    const term = parseTerm(termRaw);
    if (!year) throw new AppError(400, "Academic year looks like 2026-27.", "BAD_YEAR");
    if (!term) throw new AppError(400, "Choose Sem A, Sem B, or Summer.", "BAD_TERM");
    const archived = await prisma.archive.findFirst({ where: { academicYear: year, term } });
    if (archived) {
      throw new AppError(400, `${year} ${termLabel(term)} is already archived. Choose a different year or term.`, "TERM_ARCHIVED");
    }
    const current = await this.getWindows();
    const changing = current.academicYear !== year || current.term !== term;
    if (changing && current.yearReady) {
      const live = await prisma.topic.count();
      const groups = await prisma.projectGroup.count();
      if (live > 0 || groups > 0) {
        throw new AppError(
          400,
          "Archive this term before you change the academic year or term.",
          "LIVE_DATA",
        );
      }
    }
    await prisma.setting.upsert({
      where: { key: YEAR_KEY },
      create: { key: YEAR_KEY, value: year },
      update: { value: year },
    });
    await prisma.setting.upsert({
      where: { key: TERM_KEY },
      create: { key: TERM_KEY, value: term },
      update: { value: term },
    });
    if (changing) {
      await writeFlag(TOPICS_KEY, false);
      await writeFlag(APPLICATIONS_KEY, false);
    }
    return this.getWindows();
  },

  async setTopicsOpen(open: boolean) {
    const windows = await this.getWindows();
    if (!windows.yearReady) {
      throw new AppError(400, "Set the academic year and term on Windows before opening topic collection.", "YEAR_REQUIRED");
    }
    await writeFlag(TOPICS_KEY, open);
    return this.getWindows();
  },

  /** Closing does not email. Opening sends Applications Window Open to every student. */
  async setApplicationsOpen(open: boolean) {
    const windows = await this.getWindows();
    if (!windows.yearReady) {
      throw new AppError(400, "Set the academic year and term on Windows before opening applications.", "YEAR_REQUIRED");
    }
    const wasOpen = windows.applicationsOpen;
    await writeFlag(APPLICATIONS_KEY, open);
    if (open && !wasOpen) {
      const students = await prisma.user.findMany({ where: { role: "student" } });
      for (const student of students) {
        await notifyUser(TemplateName.applicationsWindowOpen, student, {
          term: windows.termLabel,
          academic_year: windows.academicYear,
        });
      }
    }
    return this.getWindows();
  },
};
