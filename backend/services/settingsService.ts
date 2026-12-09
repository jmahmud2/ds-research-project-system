/**
 * One academic year and one term. Open/closed comes from Stage Management dates (calendar days).
 * Archiving the term resets the year and clears stage dates.
 */
import type { Term } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { isStageOpenOn, parseDateInput, STAGE_TEMPLATES, StageCode } from "../utils/stages.js";
import { formatAcademicYear, parseAcademicYear, parseTerm, termLabel } from "../utils/term.js";
import { TemplateName } from "../utils/templateNames.js";
import { notifyUser } from "./notify.js";
import { quotaService } from "./quotaService.js";

const YEAR_KEY = "cycle.academicYear";
const TERM_KEY = "cycle.term";
const MAILED_APPLY_KEY = "mailed.applications";

function publicStage(row: {
  id: number;
  code: string;
  description: string;
  sortOrder: number;
  startDate: Date | null;
  endDate: Date | null;
}) {
  const open = isStageOpenOn(row);
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    sortOrder: row.sortOrder,
    startDate: row.startDate ? row.startDate.toISOString() : null,
    endDate: row.endDate ? row.endDate.toISOString() : null,
    open,
  };
}

async function ensureStages() {
  for (const template of STAGE_TEMPLATES) {
    await prisma.stage.upsert({
      where: { code: template.code },
      create: { code: template.code, description: template.description, sortOrder: template.sortOrder },
      update: {},
    });
  }
  return prisma.stage.findMany({ orderBy: { sortOrder: "asc" } });
}

async function clearStageDates() {
  await prisma.stage.updateMany({ data: { startDate: null, endDate: null } });
  await prisma.setting.deleteMany({ where: { key: MAILED_APPLY_KEY } });
}

export type WindowSnapshot = {
  academicYear: string;
  term: Term | null;
  termLabel: string;
  yearReady: boolean;
  topicsOpen: boolean;
  applicationsOpen: boolean;
  selectOpen: boolean;
  pendingCount: number;
  acceptedCount: number;
  canArchive: boolean;
  hint: string;
  stages: ReturnType<typeof publicStage>[];
};

export const settingsService = {
  async resetLiveTerm() {
    await prisma.setting.deleteMany({ where: { key: { in: [YEAR_KEY, TERM_KEY, MAILED_APPLY_KEY] } } });
    await clearStageDates();
  },

  async getWindows(): Promise<WindowSnapshot> {
    const stages = await ensureStages();
    const yearRow = await prisma.setting.findUnique({ where: { key: YEAR_KEY } });
    const termRow = await prisma.setting.findUnique({ where: { key: TERM_KEY } });
    const academicYear = parseAcademicYear(yearRow?.value) ?? "";
    const term = parseTerm(termRow?.value);
    const yearReady = Boolean(academicYear && term);
    const byCode = new Map(stages.map((row) => [row.code, row]));
    const topicsOpen = yearReady && isStageOpenOn(byCode.get(StageCode.TEACHER_ENTER_TOPICS) ?? { startDate: null, endDate: null });
    const applicationsOpen =
      yearReady && isStageOpenOn(byCode.get(StageCode.STUDENT_APPLY) ?? { startDate: null, endDate: null });
    const selectOpen = yearReady && isStageOpenOn(byCode.get(StageCode.TEACHER_SELECT) ?? { startDate: null, endDate: null });
    if (applicationsOpen) await maybeMailApplicationsOpen(academicYear, termLabel(term));
    const [pendingCount, acceptedCount] = await Promise.all([
      prisma.application.count({ where: { status: "pending" } }),
      prisma.application.count({ where: { status: "accepted" } }),
    ]);
    const openBits = [
      topicsOpen ? "professors may enter topics" : "",
      applicationsOpen ? "groups may apply" : "",
      selectOpen ? "professors may accept or reject" : "",
    ].filter(Boolean);
    let hint = "Set the academic year and term, then set start and end dates on each stage.";
    if (yearReady && openBits.length) {
      hint = `${formatAcademicYear(academicYear)} ${termLabel(term)}: ${openBits.join("; ")}.`;
    } else if (yearReady) {
      hint = `${formatAcademicYear(academicYear)} ${termLabel(term)}. No stage is open today. You can archive this term when you are finished.`;
    }
    return {
      academicYear,
      term,
      termLabel: termLabel(term),
      yearReady,
      topicsOpen,
      applicationsOpen,
      selectOpen,
      pendingCount,
      acceptedCount,
      canArchive: yearReady && !topicsOpen && !applicationsOpen && !selectOpen,
      hint,
      stages: stages.map(publicStage),
    };
  },

  async topicsOpen() {
    return (await this.getWindows()).topicsOpen;
  },

  async applicationsOpen() {
    return (await this.getWindows()).applicationsOpen;
  },

  async selectOpen() {
    return (await this.getWindows()).selectOpen;
  },

  async getStage(id: number) {
    await ensureStages();
    const row = await prisma.stage.findUnique({ where: { id } });
    if (!row) throw new AppError(404, "Stage not found.", "NOT_FOUND");
    return publicStage(row);
  },

  async updateStage(id: number, data: { description?: string; startDate?: string; endDate?: string }) {
    const windows = await this.getWindows();
    if (!windows.yearReady) {
      throw new AppError(400, "Set the academic year and term on Stage Management first.", "YEAR_REQUIRED");
    }
    const existing = await prisma.stage.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, "Stage not found.", "NOT_FOUND");
    let startDate = existing.startDate;
    let endDate = existing.endDate;
    if (data.startDate) startDate = parseDateInput(data.startDate, "start");
    if (data.endDate) endDate = parseDateInput(data.endDate, "end");
    if (startDate && endDate && startDate > endDate) {
      throw new AppError(400, "The start date must be on or before the end date.", "BAD_DATES");
    }
    const description = data.description?.trim() || existing.description;
    if (existing.code === StageCode.TEACHER_ENTER_TOPICS && (startDate || endDate)) {
      await quotaService.assertSessionQuotasReady();
    }
    await prisma.stage.update({
      where: { id },
      data: { description, startDate, endDate },
    });
    return this.getWindows();
  },

  async setTerm(academicYearRaw: unknown, termRaw: unknown) {
    const year = parseAcademicYear(academicYearRaw);
    const term = parseTerm(termRaw);
    if (!year) throw new AppError(400, "Choose an academic year.", "BAD_YEAR");
    if (!term) throw new AppError(400, "Choose Sem B or Summer. Research project is not offered in Sem A.", "BAD_TERM");
    const archived = await prisma.archive.findFirst({ where: { academicYear: year, term } });
    if (archived) {
      throw new AppError(400, `${formatAcademicYear(year)} ${termLabel(term)} is already archived. Choose a different year or term.`, "TERM_ARCHIVED");
    }
    const current = await this.getWindows();
    const changing = current.academicYear !== year || current.term !== term;
    if (changing && current.yearReady) {
      const live = await prisma.topic.count();
      const groups = await prisma.projectGroup.count();
      if (live > 0 || groups > 0) {
        throw new AppError(400, "Archive this term before you change the academic year or term.", "LIVE_DATA");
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
      await clearStageDates();
      await prisma.setting.deleteMany({ where: { key: MAILED_APPLY_KEY } });
    }
    return this.getWindows();
  },
};

async function maybeMailApplicationsOpen(academicYear: string, term: string) {
  const mailed = await prisma.setting.findUnique({ where: { key: MAILED_APPLY_KEY } });
  if (mailed?.value === "true") return;
  await prisma.setting.upsert({
    where: { key: MAILED_APPLY_KEY },
    create: { key: MAILED_APPLY_KEY, value: "true" },
    update: { value: "true" },
  });
  const students = await prisma.user.findMany({ where: { role: "student" } });
  for (const student of students) {
    await notifyUser(TemplateName.applicationsWindowOpen, student, {
      term,
      academic_year: academicYear,
    });
  }
}
