/**
 * One academic year. Terms run Sem B, then Summer. Open/closed comes from Stage Management dates.
 * Archiving Sem B opens Summer. Archiving Summer resets the year.
 */
import type { Term } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { isStageOpenOn, parseDateInput, STAGE_TEMPLATES, StageCode } from "../utils/stages.js";
import { formatAcademicYear, nextTerm, parseAcademicYear, parseTerm, termLabel } from "../utils/term.js";
import { TemplateName } from "../utils/templateNames.js";
import { notifyUser } from "./notify.js";
import { quotaService } from "./quotaService.js";

const YEAR_KEY = "cycle.academicYear";
const TERM_KEY = "cycle.term";
const MAILED_APPLY_KEY = "mailed.applications";
const MAILED_RESULTS_KEY = "mailed.selectResults";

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
    await prisma.setting.deleteMany({ where: { key: { in: [MAILED_APPLY_KEY, MAILED_RESULTS_KEY] } } });
}

export type WindowSnapshot = {
  academicYear: string;
  term: Term | null;
  termLabel: string;
  nextTerm: Term | null;
  nextTermLabel: string;
  archivedTerms: string[];
  yearComplete: boolean;
  yearReady: boolean;
  topicsOpen: boolean;
  applicationsOpen: boolean;
  selectOpen: boolean;
  pendingCount: number;
  acceptedCount: number;
  canArchive: boolean;
  quotasReady: boolean;
  missingQuotaNames: string[];
  hint: string;
  stages: ReturnType<typeof publicStage>[];
};

async function archivedTermsFor(year: string) {
  if (!year) return [] as Term[];
  const rows = await prisma.archive.findMany({ where: { academicYear: year }, select: { term: true } });
  return rows.map((row) => row.term);
}

export const settingsService = {
  async resetLiveTerm() {
    await prisma.setting.deleteMany({ where: { key: { in: [YEAR_KEY, TERM_KEY, MAILED_APPLY_KEY, MAILED_RESULTS_KEY] } } });
    await clearStageDates();
  },

  async getWindows(): Promise<WindowSnapshot> {
    const stages = await ensureStages();
    const yearRow = await prisma.setting.findUnique({ where: { key: YEAR_KEY } });
    const termRow = await prisma.setting.findUnique({ where: { key: TERM_KEY } });
    const academicYear = parseAcademicYear(yearRow?.value) ?? "";
    const term = parseTerm(termRow?.value);
    const archivedTerms = await archivedTermsFor(academicYear);
    const upcoming = nextTerm(archivedTerms);
    const yearComplete = Boolean(academicYear && upcoming === null);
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
    let hint = "Set the academic year. Terms run Sem B, then Summer. Set start and end dates on each stage.";
    const missingQuotaNames = academicYear ? await quotaService.missingActiveAllocations(academicYear) : [];
    const quotasReady = yearReady && missingQuotaNames.length === 0;
    if (yearComplete) {
      hint = `${formatAcademicYear(academicYear)} is fully archived (Sem B and Summer). Set the next academic year to start Sem B.`;
    } else if (yearReady && !quotasReady) {
      hint = `${formatAcademicYear(academicYear)} ${termLabel(term)}. Allocate a group quota to every active professor on Supervision Quota before you can set stage dates. Missing: ${missingQuotaNames.join(", ")}.`;
    } else if (yearReady && openBits.length) {
      hint = `${formatAcademicYear(academicYear)} ${termLabel(term)}: ${openBits.join("; ")}.`;
    } else if (yearReady) {
      hint = `${formatAcademicYear(academicYear)} ${termLabel(term)}. No stage is open today. You can archive this term when you are finished.`;
    }
    return {
      academicYear,
      term,
      termLabel: termLabel(term),
      nextTerm: upcoming,
      nextTermLabel: termLabel(upcoming),
      archivedTerms: archivedTerms.map((code) => termLabel(code)),
      yearComplete,
      yearReady,
      topicsOpen,
      applicationsOpen,
      selectOpen,
      pendingCount,
      acceptedCount,
      canArchive: yearReady && !topicsOpen && !applicationsOpen && !selectOpen,
      quotasReady,
      missingQuotaNames,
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
    if (startDate || endDate) {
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
    if (!year) throw new AppError(400, "Choose an academic year.", "BAD_YEAR");
    const archived = await archivedTermsFor(year);
    const upcoming = nextTerm(archived);
    if (!upcoming) {
      throw new AppError(
        400,
        `${formatAcademicYear(year)} is fully archived (Sem B and Summer). Choose a new academic year.`,
        "YEAR_ARCHIVED",
      );
    }
    const requested = parseTerm(termRaw);
    if (requested && requested !== upcoming) {
      throw new AppError(
        400,
        `Research project runs Sem B, then Summer. The next term for ${formatAcademicYear(year)} is ${termLabel(upcoming)}.`,
        "TERM_SEQUENCE",
      );
    }
    const term = upcoming;
    const current = await this.getWindows();
    if (current.yearReady && current.academicYear && current.academicYear !== year && !current.yearComplete) {
      throw new AppError(
        400,
        `Finish ${formatAcademicYear(current.academicYear)} first (Sem B, then Summer). Archive the current term before you change year.`,
        "YEAR_IN_PROGRESS",
      );
    }
    const changing = current.academicYear !== year || current.term !== term;
    if (changing && current.yearReady) {
      const groups = await prisma.projectGroup.count();
      const apps = await prisma.application.count();
      if (groups > 0 || apps > 0) {
        throw new AppError(400, "Archive this term before you change the academic year.", "LIVE_DATA");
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
    if (current.academicYear && current.academicYear !== year) {
      const teachers = await prisma.user.findMany({ where: { role: "teacher" }, select: { id: true } });
      const previous = await prisma.teacherQuota.findMany({ where: { academicYear: current.academicYear } });
      const statusByTeacher = new Map(previous.map((row) => [row.teacherId, row.status]));
      for (const teacher of teachers) {
        await prisma.teacherQuota.upsert({
          where: { academicYear_teacherId: { academicYear: year, teacherId: teacher.id } },
          create: {
            academicYear: year,
            teacherId: teacher.id,
            allocated: 0,
            status: statusByTeacher.get(teacher.id) ?? "active",
          },
          update: { allocated: 0, status: statusByTeacher.get(teacher.id) ?? "active" },
        });
      }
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
