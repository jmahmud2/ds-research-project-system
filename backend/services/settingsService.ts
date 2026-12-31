/**
 * One academic year. Terms run Sem B, then Summer.
 * Allocation rounds inside a term follow Capstone: Enable, set dates, Start.
 * Open/closed uses the started round’s calendar days.
 */
import type { Term } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { hideFilledTopics } from "../utils/quota.js";
import {
  CATALOG_STAGE_CODES,
  TOTAL_ROUNDS,
  catalogCodesForRound,
  isStageDateOver,
  isStageOpenOn,
  parseDateInput,
  stagesForRound,
  StageCode,
} from "../utils/stages.js";
import { formatAcademicYear, nextTerm, parseAcademicYear, parseTerm, termLabel } from "../utils/term.js";
import { TemplateName } from "../utils/templateNames.js";
import { notifyUser } from "./notify.js";
import { quotaService } from "./quotaService.js";

const YEAR_KEY = "cycle.academicYear";
const TERM_KEY = "cycle.term";
const STARTED_KEY = "cycle.startedRound";
const SESSION_ENDED_KEY = "cycle.sessionEnded";
const MAILED_APPLY_KEY = "mailed.applications";
const MAILED_RESULTS_KEY = "mailed.selectResults";
const WINDOWS_TTL_MS = 2000;

let windowsCache: { at: number; value: WindowSnapshot } | null = null;

function publicStage(row: {
  id: number;
  round: number;
  code: string;
  description: string;
  sortOrder: number;
  startDate: Date | null;
  endDate: Date | null;
}) {
  const open = isStageOpenOn(row);
  return {
    id: row.id,
    round: row.round,
    code: row.code,
    description: row.description,
    sortOrder: row.sortOrder,
    startDate: row.startDate ? row.startDate.toISOString() : null,
    endDate: row.endDate ? row.endDate.toISOString() : null,
    open,
  };
}

function invalidateWindows() {
  windowsCache = null;
}

function catalogOrder(code: string) {
  const index = CATALOG_STAGE_CODES.indexOf(code as (typeof CATALOG_STAGE_CODES)[number]);
  return index === -1 ? 99 : index;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function isOver(stages: { endDate: Date | null }[], now = new Date()) {
  const dated = stages.filter((row): row is { endDate: Date } => Boolean(row.endDate));
  if (dated.length === 0) return false;
  const lastEnd = dated.reduce((latest, row) => (row.endDate > latest ? row.endDate : latest), dated[0].endDate);
  return isStageDateOver(lastEnd, now);
}

function datesReady(stages: { code: string; startDate: Date | null; endDate: Date | null }[], round: number) {
  const required = catalogCodesForRound(round);
  if (stages.length < required.length) return false;
  const codes = new Set(stages.map((row) => row.code));
  return (
    required.every((code) => codes.has(code)) &&
    stages.every((row) => row.startDate && row.endDate && row.startDate <= row.endDate)
  );
}

async function catalogStages(round: number) {
  const stages = await prisma.stage.findMany({
    where: { round, code: { in: catalogCodesForRound(round) } },
  });
  stages.sort((a, b) => catalogOrder(a.code) - catalogOrder(b.code));
  return stages;
}

async function allCatalogStages() {
  const stages = await prisma.stage.findMany({
    where: { code: { in: [...CATALOG_STAGE_CODES] } },
  });
  stages.sort((a, b) => a.round - b.round || catalogOrder(a.code) - catalogOrder(b.code));
  return stages;
}

async function dropTeacherEnterAfterRoundOne() {
  await prisma.stage.deleteMany({
    where: { round: { gt: 1 }, code: StageCode.TEACHER_ENTER_TOPICS },
  });
}

async function getStartedRound() {
  const row = await prisma.setting.findUnique({ where: { key: STARTED_KEY } });
  return row ? Number(row.value) || 0 : 0;
}

async function sessionHasEnded() {
  const row = await prisma.setting.findUnique({ where: { key: SESSION_ENDED_KEY } });
  return row?.value === "1";
}

async function setSessionEnded(ended: boolean) {
  if (ended) {
    await prisma.setting.upsert({
      where: { key: SESSION_ENDED_KEY },
      create: { key: SESSION_ENDED_KEY, value: "1" },
      update: { value: "1" },
    });
    return;
  }
  await prisma.setting.deleteMany({ where: { key: SESSION_ENDED_KEY } });
}

async function undoableArchive() {
  const row = await prisma.archive.findFirst({
    where: { rollbackJson: { not: null } },
    orderBy: { createdAt: "desc" },
  });
  if (!row?.rollbackJson) return null;
  const [students, groups, started] = await Promise.all([
    prisma.user.count({ where: { role: "student" } }),
    prisma.projectGroup.count(),
    getStartedRound(),
  ]);
  if (students > 0 || groups > 0 || started > 0) return null;
  const { academicYear, term } = await yearTerm();
  if (row.term === "SEM_B") {
    if (academicYear !== row.academicYear || term !== "SUMMER") return null;
  } else if (academicYear) {
    return null;
  }
  return { id: row.id, label: row.label };
}

async function setStartedRound(round: number) {
  await prisma.setting.upsert({
    where: { key: STARTED_KEY },
    create: { key: STARTED_KEY, value: String(round) },
    update: { value: String(round) },
  });
}

/** Every student is on an accepted group. */
async function allStudentsPlaced() {
  const studentCount = await prisma.user.count({ where: { role: "student" } });
  if (studentCount === 0) return false;
  const placed = await prisma.application.findMany({
    where: { status: "accepted" },
    include: { group: { include: { members: true } } },
  });
  const placedIds = [...new Set(placed.flatMap((row) => row.group.members.map((member) => member.userId)))];
  const leftover = await prisma.user.count({
    where: placedIds.length ? { role: "student", id: { notIn: placedIds } } : { role: "student" },
  });
  return leftover === 0;
}

async function createRoundStages(round: number, fromDate?: Date) {
  await dropTeacherEnterAfterRoundOne();
  const existing = await catalogStages(round);
  const existingCodes = new Set(existing.map((row) => row.code));
  const startBase = fromDate ?? new Date();
  const templates = stagesForRound(round);
  const missing = templates.filter((item) => !existingCodes.has(item.code));
  if (missing.length === 0) return existing;
  await prisma.stage.createMany({
    data: missing.map((item) => {
      const slot = Math.max(templates.findIndex((template) => template.code === item.code), 0);
      const startDate = addDays(startBase, slot * 10);
      return {
        round,
        code: item.code,
        description: item.description,
        sortOrder: item.sortOrder,
        startDate,
        endDate: addDays(startDate, 9),
      };
    }),
  });
  return catalogStages(round);
}

async function resetTermQuotas(academicYear: string) {
  await prisma.topic.updateMany({ data: { groupQuota: 0 } });
  await prisma.teacherQuota.updateMany({ where: { academicYear }, data: { allocated: 0 } });
}

async function clearStageSchedule() {
  await prisma.stage.deleteMany();
  await prisma.setting.deleteMany({
    where: {
      OR: [
        { key: STARTED_KEY },
        { key: { startsWith: MAILED_APPLY_KEY } },
        { key: { startsWith: MAILED_RESULTS_KEY } },
      ],
    },
  });
  invalidateWindows();
}

async function yearTerm() {
  const yearRow = await prisma.setting.findUnique({ where: { key: YEAR_KEY } });
  const termRow = await prisma.setting.findUnique({ where: { key: TERM_KEY } });
  const academicYear = parseAcademicYear(yearRow?.value) ?? "";
  const term = parseTerm(termRow?.value);
  return { academicYear, term, yearReady: Boolean(academicYear && term) };
}

async function stageFlags() {
  const { academicYear, term, yearReady } = await yearTerm();
  const startedRound = yearReady ? await getStartedRound() : 0;
  const live = startedRound > 0 ? await catalogStages(startedRound) : [];
  const byCode = new Map(live.map((row) => [row.code, row]));
  const empty = { startDate: null, endDate: null };
  return {
    academicYear,
    term,
    yearReady,
    startedRound,
    topicsOpen: yearReady && startedRound === 1 && isStageOpenOn(byCode.get(StageCode.TEACHER_ENTER_TOPICS) ?? empty),
    applicationsOpen: yearReady && startedRound >= 1 && isStageOpenOn(byCode.get(StageCode.STUDENT_APPLY) ?? empty),
    selectOpen: yearReady && startedRound >= 1 && isStageOpenOn(byCode.get(StageCode.TEACHER_SELECT) ?? empty),
  };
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
  sessionEnded: boolean;
  archiveBlockedReason: string | null;
  canUndoArchive: boolean;
  undoArchiveId: number | null;
  undoArchiveLabel: string;
  quotasReady: boolean;
  missingQuotaNames: string[];
  hint: string;
  stages: ReturnType<typeof publicStage>[];
  enabledRound: number;
  startedRound: number;
  nextRound: number;
  currentRoundOver: boolean;
  canEnableNext: boolean;
  canStartEnabled: boolean;
  canStartAnotherRound: boolean;
  canEndSession: boolean;
  allStudentsPlaced: boolean;
};

async function archivedTermsFor(year: string) {
  if (!year) return [] as Term[];
  const rows = await prisma.archive.findMany({ where: { academicYear: year }, select: { term: true } });
  return rows.map((row) => row.term);
}

function roundHint(args: {
  yearReady: boolean;
  yearComplete: boolean;
  academicYear: string;
  term: Term | null;
  quotasReady: boolean;
  missingQuotaNames: string[];
  topicsOpen: boolean;
  applicationsOpen: boolean;
  selectOpen: boolean;
  startedRound: number;
  enabledRound: number;
}) {
  if (args.yearComplete) {
    return `${formatAcademicYear(args.academicYear)} is fully archived (Sem B and Summer). Set the next academic year to start Sem B.`;
  }
  if (!args.yearReady) {
    return "Set the academic year. Terms run Sem B, then Summer. Enable a round, set dates, then Start the round.";
  }
  const label = `${formatAcademicYear(args.academicYear)} ${termLabel(args.term)}`;
  if (!args.quotasReady) {
    return `${label}. Allocate a group quota to every active professor on Supervision Quota before you start round 1. Missing: ${args.missingQuotaNames.join(", ")}.`;
  }
  const openBits = [
    args.topicsOpen ? "professors may enter topics" : "",
    args.applicationsOpen ? "groups may apply" : "",
    args.selectOpen ? "professors may accept or reject" : "",
  ].filter(Boolean);
  if (openBits.length) return `${label}: ${openBits.join("; ")}.`;
  if (args.startedRound > 0) {
    return `${label}. Round ${args.startedRound} is started. Staff can enable the next round or end the session without waiting for the stage dates. Professors and students still follow the dates.`;
  }
  if (args.enabledRound > 0) {
    return `${label}. Round ${args.enabledRound} is enabled. Set the dates, then start the round.`;
  }
  return `${label}. Enable the first round, set dates, then start it. End the session when the term’s allocation is finished. That resets quotas to 0.`;
}

export const settingsService = {
  invalidate() {
    invalidateWindows();
  },

  async ensureReady() {
    await dropTeacherEnterAfterRoundOne();
  },

  async resetLiveTerm() {
    await prisma.setting.deleteMany({
      where: { key: { in: [YEAR_KEY, TERM_KEY, STARTED_KEY, MAILED_APPLY_KEY, MAILED_RESULTS_KEY] } },
    });
    await prisma.stage.deleteMany();
    invalidateWindows();
  },

  async getStartedRound() {
    return getStartedRound();
  },

  /** Live Sem B or Summer. Students may only be added and allocated in this term. */
  async requireLiveTerm() {
    const { term, yearReady } = await yearTerm();
    if (!yearReady || !term || term === "SEM_A") {
      throw new AppError(
        400,
        "Set the academic year on Stage Management before adding students. The live term is Sem B, then Summer.",
        "YEAR_REQUIRED",
      );
    }
    return term;
  },

  async getWindows(): Promise<WindowSnapshot> {
    if (windowsCache && Date.now() - windowsCache.at < WINDOWS_TTL_MS) return windowsCache.value;
    await dropTeacherEnterAfterRoundOne();
    const flags = await stageFlags();
    const { academicYear, term, yearReady, startedRound, topicsOpen, applicationsOpen, selectOpen } = flags;
    const stages = yearReady ? await allCatalogStages() : [];
    const archivedTerms = await archivedTermsFor(academicYear);
    const upcoming = nextTerm(archivedTerms);
    const yearComplete = Boolean(academicYear && upcoming === null);
    const [pendingCount, acceptedCount] = await Promise.all([
      prisma.application.count({ where: { status: "pending" } }),
      prisma.application.count({ where: { status: "accepted" } }),
    ]);
    const missingQuotaNames = academicYear ? await quotaService.missingActiveAllocations(academicYear) : [];
    const quotasReady = yearReady && missingQuotaNames.length === 0;
    const enabledRound = stages.reduce((max, row) => Math.max(max, row.round), 0);
    const currentStages = startedRound > 0 ? stages.filter((row) => row.round === startedRound) : [];
    const pendingStages = stages.filter((row) => row.round === enabledRound);
    const currentRoundOver = startedRound > 0 && isOver(currentStages);
    const studentsPlaced = startedRound > 0 && (await allStudentsPlaced());
    const nextRound = enabledRound + 1;
    const canEnableNext =
      yearReady &&
      !studentsPlaced &&
      ((enabledRound === 0 && startedRound === 0) || enabledRound === startedRound);
    const canStartEnabled =
      yearReady &&
      !studentsPlaced &&
      enabledRound === startedRound + 1 &&
      datesReady(pendingStages, enabledRound);
    const finishedAllRounds = startedRound >= TOTAL_ROUNDS;
    const sessionEnded = await sessionHasEnded();
    const undo = await undoableArchive();
    let archiveBlockedReason: string | null = null;
    if (!yearReady) archiveBlockedReason = "Set the academic year first.";
    else if (startedRound > 0 || !sessionEnded) {
      archiveBlockedReason = "End the session first. Archive is only available after End Session.";
    } else if (pendingCount > 0) {
      archiveBlockedReason = `Decide or withdraw waiting applications first (${pendingCount} waiting).`;
    }
    const snapshot: WindowSnapshot = {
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
      canArchive: yearReady && startedRound === 0 && sessionEnded && pendingCount === 0,
      quotasReady,
      missingQuotaNames,
      hint: roundHint({
        yearReady,
        yearComplete,
        academicYear,
        term,
        quotasReady,
        missingQuotaNames,
        topicsOpen,
        applicationsOpen,
        selectOpen,
        startedRound,
        enabledRound,
      }),
      stages: stages.map(publicStage),
      enabledRound,
      startedRound,
      nextRound,
      currentRoundOver,
      canEnableNext,
      canStartEnabled,
      canStartAnotherRound: finishedAllRounds && !studentsPlaced,
      canEndSession: startedRound > 0,
      allStudentsPlaced: studentsPlaced,
      sessionEnded,
      archiveBlockedReason,
      canUndoArchive: Boolean(undo),
      undoArchiveId: undo?.id ?? null,
      undoArchiveLabel: undo?.label ?? "",
    };
    windowsCache = { at: Date.now(), value: snapshot };
    return snapshot;
  },

  async topicsOpen() {
    return (await stageFlags()).topicsOpen;
  },

  async applicationsOpen() {
    return (await stageFlags()).applicationsOpen;
  },

  async selectOpen() {
    return (await stageFlags()).selectOpen;
  },

  async maybeMailApplicationsOpen() {
    const flags = await stageFlags();
    if (!flags.applicationsOpen) return;
    await maybeMailApplicationsOpen(flags.academicYear, termLabel(flags.term), flags.startedRound);
  },

  async bannerWindows() {
    const flags = await stageFlags();
    return {
      academicYear: flags.academicYear,
      termLabel: termLabel(flags.term),
      yearReady: flags.yearReady,
      topicsOpen: flags.topicsOpen,
      applicationsOpen: flags.applicationsOpen,
      selectOpen: flags.selectOpen,
    };
  },

  async getStage(id: number) {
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
    await prisma.stage.update({
      where: { id },
      data: { description, startDate, endDate },
    });
    invalidateWindows();
    return this.getWindows();
  },

  async enableRound(round: number) {
    const windows = await this.getWindows();
    if (!windows.yearReady) {
      throw new AppError(400, "Set the academic year on Stage Management first.", "YEAR_REQUIRED");
    }
    if (round < 1) throw new AppError(400, "That round cannot be enabled", "INVALID_ROUND");
    if (round !== windows.enabledRound + 1) {
      throw new AppError(400, "Enable the previous round first", "ROUND_ORDER");
    }
    if (round > 1) {
      if (windows.startedRound < round - 1) {
        throw new AppError(400, "Start the previous round first", "ROUND_ORDER");
      }
      if (windows.allStudentsPlaced) {
        throw new AppError(
          400,
          "Every student already has a project. End the session instead of enabling another round.",
          "ALLOCATION_COMPLETE",
        );
      }
    }
    const fromDate =
      round === 1
        ? new Date()
        : addDays(
            (await catalogStages(round - 1)).reduce(
              (latest, row) => (row.endDate && row.endDate > latest ? row.endDate : latest),
              new Date(0),
            ),
            1,
          );
    await createRoundStages(round, fromDate);
    logger.info("stages", "Round enabled (dates can now be edited; not started yet)", { round });
    invalidateWindows();
    return this.getWindows();
  },

  async startRound(round: number) {
    const windows = await this.getWindows();
    if (!windows.yearReady) {
      throw new AppError(400, "Set the academic year on Stage Management first.", "YEAR_REQUIRED");
    }
    if (round < 1) throw new AppError(400, "That round cannot be started", "INVALID_ROUND");
    if (round !== windows.startedRound + 1) {
      throw new AppError(400, "Start the previous round first", "ROUND_ORDER");
    }
    const stages = await catalogStages(round);
    if (!datesReady(stages, round)) {
      throw new AppError(
        400,
        "Enable this round and set a start and end date for every stage before starting it",
        "DATES_INCOMPLETE",
      );
    }
    if (round > 1) {
      if (windows.allStudentsPlaced) {
        throw new AppError(
          400,
          "Every student already has a project. End the session instead of starting another round.",
          "ALLOCATION_COMPLETE",
        );
      }
    } else {
      await quotaService.assertSessionQuotasReady();
    }
    await setStartedRound(round);
    await setSessionEnded(false);
    if (round > 1) await hideFilledTopics();
    logger.info("stages", "Round started", { round });
    invalidateWindows();
    await this.maybeMailApplicationsOpen();
    return this.getWindows();
  },

  async enableAnotherRound() {
    const windows = await this.getWindows();
    if (windows.startedRound < TOTAL_ROUNDS) {
      throw new AppError(400, "Enable extra rounds after the first three rounds have ended", "ROUNDS_INCOMPLETE");
    }
    return this.enableRound(windows.enabledRound + 1);
  },

  async startAnotherRound() {
    const windows = await this.getWindows();
    if (windows.startedRound < TOTAL_ROUNDS) {
      throw new AppError(400, "Start the first three rounds before adding another", "ROUNDS_INCOMPLETE");
    }
    return this.startRound(windows.startedRound + 1);
  },

  /** Clears the round schedule and resets group quotas for this semester session. */
  async endSession() {
    const windows = await this.getWindows();
    if (windows.startedRound < 1) {
      throw new AppError(400, "Start a round before ending the session", "ROUNDS_INCOMPLETE");
    }
    await clearStageSchedule();
    await setSessionEnded(true);
    if (windows.academicYear) await resetTermQuotas(windows.academicYear);
    logger.info("stages", "Session ended; quotas reset to 0", {
      lastRound: windows.startedRound,
      year: windows.academicYear,
      term: windows.term,
    });
    invalidateWindows();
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
      await clearStageSchedule();
      await setSessionEnded(false);
    }
    invalidateWindows();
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

async function maybeMailApplicationsOpen(academicYear: string, term: string, round: number) {
  const key = `${MAILED_APPLY_KEY}.${round || 1}`;
  const mailed = await prisma.setting.findUnique({ where: { key } });
  if (mailed?.value === "true") return;
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: "true" },
    update: { value: "true" },
  });
  const placed = await prisma.application.findMany({
    where: { status: "accepted" },
    include: { group: { include: { members: true } } },
  });
  const placedIds = [...new Set(placed.flatMap((row) => row.group.members.map((member) => member.userId)))];
  const students = await prisma.user.findMany({
    where: placedIds.length ? { role: "student", id: { notIn: placedIds } } : { role: "student" },
    select: { eid: true, email: true, firstName: true, lastName: true, studentId: true },
  });
  for (const student of students) {
    notifyUser(TemplateName.applicationsWindowOpen, student, {
      term,
      academic_year: academicYear,
    });
  }
}
