/**
 * One academic-year archive (Capstone-style). Sem B and Summer rows share that year.
 * Archiving Sem B opens Summer. Archiving Summer clears the live year.
 * Topics stay. Groups and applications are removed. Quotas are already 0 after End Session;
 * this archive also zeros allocated quota if the session was never started.
 */
import type { Term } from "@prisma/client";
import { prisma } from "../database/index.js";
import { parseCsv } from "../utils/csv.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { personDisplayName, teacherDisplayName } from "../utils/names.js";
import { formatAcademicYear, parseAcademicYear, parseTerm, termLabel, termSummary } from "../utils/term.js";
import { membersText } from "./groupService.js";
import { settingsService } from "./settingsService.js";

const YEAR_KEY = "cycle.academicYear";
const TERM_KEY = "cycle.term";
const STARTED_KEY = "cycle.startedRound";
const SESSION_ENDED_KEY = "cycle.sessionEnded";
const MAILED_APPLY_KEY = "mailed.applications";
const MAILED_RESULTS_KEY = "mailed.selectResults";

type LiveSnapshot = {
  version: 1;
  academicYear: string;
  term: Term;
  settings: { key: string; value: string }[];
  stages: {
    round: number;
    code: string;
    description: string;
    sortOrder: number;
    startDate: string | null;
    endDate: string | null;
  }[];
  students: {
    eid: string;
    studentId: string | null;
    email: string;
    firstName: string;
    lastName: string;
    passwordHash: string;
    programme: string | null;
    course: string | null;
    mustChangePassword: boolean;
    lastAccess: string | null;
    createdAt: string;
    term?: Term | null;
  }[];
  groups: {
    name: string;
    groupNumber: string | null;
    course: string;
    programme: string;
    createdAt: string;
    leaderEid: string;
    members: { eid: string; inviteStatus: "pending" | "accepted" | "declined"; respondedAt: string | null }[];
  }[];
  applications: {
    leaderEid: string;
    topicId: number;
    round: number;
    status: "pending" | "accepted" | "rejected" | "withdrawn";
    placedByStaff: boolean;
    createdAt: string;
    decidedAt: string | null;
  }[];
  topicQuotas: { id: number; groupQuota: number }[];
  teacherQuotas: { teacherId: number; allocated: number; status: "active" | "inactive" }[];
};

async function captureLiveState(academicYear: string, term: Term): Promise<LiveSnapshot> {
  const [settings, stages, students, groups, applications, topics, quotas] = await Promise.all([
    prisma.setting.findMany({
      where: {
        OR: [
          { key: { in: [YEAR_KEY, TERM_KEY, STARTED_KEY, SESSION_ENDED_KEY] } },
          { key: { startsWith: MAILED_APPLY_KEY } },
          { key: { startsWith: MAILED_RESULTS_KEY } },
        ],
      },
    }),
    prisma.stage.findMany({ orderBy: [{ round: "asc" }, { sortOrder: "asc" }] }),
    prisma.user.findMany({ where: { role: "student" } }),
    prisma.projectGroup.findMany({
      include: { leader: true, members: { include: { user: true } } },
      orderBy: { id: "asc" },
    }),
    prisma.application.findMany({ include: { group: { include: { leader: true } } }, orderBy: { id: "asc" } }),
    prisma.topic.findMany({ select: { id: true, groupQuota: true } }),
    prisma.teacherQuota.findMany({ where: { academicYear } }),
  ]);
  return {
    version: 1,
    academicYear,
    term,
    settings: settings.map((row) => ({ key: row.key, value: row.value })),
    stages: stages.map((row) => ({
      round: row.round,
      code: row.code,
      description: row.description,
      sortOrder: row.sortOrder,
      startDate: row.startDate?.toISOString() ?? null,
      endDate: row.endDate?.toISOString() ?? null,
    })),
    students: students.map((row) => ({
      eid: row.eid,
      studentId: row.studentId,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      passwordHash: row.passwordHash,
      programme: row.programme,
      course: row.course,
      mustChangePassword: row.mustChangePassword,
      lastAccess: row.lastAccess?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      term: row.term,
    })),
    groups: groups.map((row) => ({
      name: row.name,
      groupNumber: row.groupNumber,
      course: row.course,
      programme: row.programme,
      createdAt: row.createdAt.toISOString(),
      leaderEid: row.leader.eid,
      members: row.members.map((member) => ({
        eid: member.user.eid,
        inviteStatus: member.inviteStatus,
        respondedAt: member.respondedAt?.toISOString() ?? null,
      })),
    })),
    applications: applications.map((row) => ({
      leaderEid: row.group.leader.eid,
      topicId: row.topicId,
      round: row.round,
      status: row.status,
      placedByStaff: row.placedByStaff,
      createdAt: row.createdAt.toISOString(),
      decidedAt: row.decidedAt?.toISOString() ?? null,
    })),
    topicQuotas: topics,
    teacherQuotas: quotas.map((row) => ({
      teacherId: row.teacherId,
      allocated: row.allocated,
      status: row.status,
    })),
  };
}

type ArchiveRow = {
  id: number;
  label: string;
  academicYear: string;
  term: Term;
  createdAt: Date;
  _count?: { records: number };
};

function publicYear(
  parts: ArchiveRow[],
  currentYear: string,
): {
  id: number;
  label: string;
  academicYear: string;
  termSummary: string;
  createdAt: string;
  recordCount: number;
  isCurrent: boolean;
} {
  const first = parts[0];
  const recordCount = parts.reduce((sum, row) => sum + (row._count?.records ?? 0), 0);
  const created = parts.reduce((earliest, row) => (row.createdAt < earliest ? row.createdAt : earliest), first.createdAt);
  return {
    id: first.id,
    label: formatAcademicYear(first.academicYear),
    academicYear: first.academicYear,
    termSummary: termSummary(parts.map((row) => row.term)),
    createdAt: created.toISOString(),
    recordCount,
    isCurrent: first.academicYear === currentYear,
  };
}

function publicRecord(row: {
  id: number;
  term: Term;
  groupName: string;
  groupNumber: string | null;
  course: string;
  programme: string;
  topicTitle: string;
  topicDescription: string;
  supervisorEid: string;
  supervisorName: string;
  leaderEid: string;
  leaderName: string;
  studentEid: string;
  studentName: string;
  studentId: string | null;
  members: string;
  decidedAt: Date | null;
}) {
  return {
    id: row.id,
    term: row.term,
    termLabel: termLabel(row.term),
    groupName: row.groupName,
    groupNumber: row.groupNumber,
    course: row.course,
    programme: row.programme,
    topicTitle: row.topicTitle,
    topicDescription: row.topicDescription,
    supervisorEid: row.supervisorEid,
    supervisorName: row.supervisorName,
    leaderEid: row.leaderEid,
    leaderName: row.leaderName,
    studentEid: row.studentEid,
    studentName: row.studentName || row.leaderName,
    studentId: row.studentId,
    members: row.members,
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
  };
}

async function currentYear() {
  const row = await prisma.setting.findUnique({ where: { key: YEAR_KEY } });
  return parseAcademicYear(row?.value) ?? "";
}

async function currentTerm(): Promise<Term | null> {
  const row = await prisma.setting.findUnique({ where: { key: TERM_KEY } });
  return parseTerm(row?.value);
}

async function yearParts(academicYear: string) {
  return prisma.archive.findMany({
    where: { academicYear },
    include: { _count: { select: { records: true } } },
    orderBy: { createdAt: "asc" },
  });
}

function yearKey(raw: string | number): { kind: "year"; year: string } | { kind: "id"; id: number } {
  const text = String(raw ?? "").trim();
  const year = parseAcademicYear(text);
  if (year) return { kind: "year", year };
  const id = Number(text);
  if (Number.isInteger(id) && id > 0) return { kind: "id", id };
  throw new AppError(404, "Archive not found.", "NOT_FOUND");
}

async function liveAcceptedRecords(term: Term | null) {
  const accepted = await prisma.application.findMany({
    where: { status: "accepted" },
    include: {
      group: { include: { leader: true, members: { include: { user: true } } } },
      topic: { include: { owner: true } },
    },
    orderBy: { id: "asc" },
  });
  const code = term ?? "SEM_B";
  return accepted.flatMap((row) => {
    const members = membersText(row.group.members);
    return row.group.members.map((member, index) =>
      publicRecord({
        id: -(row.id * 1000 + index + 1),
        term: code,
        groupName: row.group.name,
        groupNumber: row.group.groupNumber,
        course: row.group.course,
        programme: row.group.programme,
        topicTitle: row.topic.title,
        topicDescription: row.topic.description,
        supervisorEid: row.topic.owner.eid,
        supervisorName: teacherDisplayName(row.topic.owner.firstName, row.topic.owner.lastName),
        leaderEid: row.group.leader.eid,
        leaderName: personDisplayName(row.group.leader.firstName, row.group.leader.lastName),
        studentEid: member.user.eid,
        studentName: personDisplayName(member.user.firstName, member.user.lastName),
        studentId: member.user.studentId,
        members,
        decidedAt: row.decidedAt,
      }),
    );
  });
}

async function liveMemberCount() {
  const accepted = await prisma.application.findMany({
    where: { status: "accepted" },
    include: { group: { include: { members: true } } },
  });
  return accepted.reduce((sum, row) => sum + row.group.members.length, 0);
}

export const archiveService = {
  async list() {
    const liveYear = await currentYear();
    const term = await currentTerm();
    const rows = await prisma.archive.findMany({
      include: { _count: { select: { records: true } } },
      orderBy: [{ academicYear: "desc" }, { createdAt: "asc" }],
    });
    const grouped = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = grouped.get(row.academicYear) ?? [];
      list.push(row);
      grouped.set(row.academicYear, list);
    }
    const years = [...grouped.values()].map((parts) => publicYear(parts, liveYear));
    if (liveYear && !grouped.has(liveYear)) {
      years.unshift({
        id: 0,
        label: formatAcademicYear(liveYear),
        academicYear: liveYear,
        termSummary: termLabel(term),
        createdAt: new Date().toISOString(),
        recordCount: await liveMemberCount(),
        isCurrent: true,
      });
    } else if (liveYear) {
      const current = years.find((row) => row.academicYear === liveYear);
      if (current) {
        current.recordCount += await liveMemberCount();
        const liveLabel = termLabel(term);
        if (liveLabel && !current.termSummary.split(", ").includes(liveLabel)) {
          current.termSummary = current.termSummary ? `${current.termSummary}, ${liveLabel}` : liveLabel;
        }
      }
    }
    return years;
  },

  async get(idOrYear: string | number) {
    const key = yearKey(idOrYear);
    const liveYear = await currentYear();
    if (key.kind === "year") {
      const parts = await yearParts(key.year);
      if (parts.length > 0) return publicYear(parts, liveYear);
      if (key.year === liveYear) {
        return {
          id: 0,
          label: formatAcademicYear(key.year),
          academicYear: key.year,
          termSummary: termLabel(await currentTerm()),
          createdAt: new Date().toISOString(),
          recordCount: await liveMemberCount(),
          isCurrent: true,
        };
      }
      throw new AppError(404, "Archive not found.", "NOT_FOUND");
    }
    const row = await prisma.archive.findUnique({ where: { id: key.id } });
    if (!row) throw new AppError(404, "Archive not found.", "NOT_FOUND");
    const parts = await yearParts(row.academicYear);
    return publicYear(parts, liveYear);
  },

  async records(idOrYear: string | number) {
    const year = await this.get(idOrYear);
    const parts = await prisma.archive.findMany({ where: { academicYear: year.academicYear }, select: { id: true } });
    const stored =
      parts.length === 0
        ? []
        : await prisma.archiveRecord.findMany({
            where: { archiveId: { in: parts.map((part) => part.id) } },
            orderBy: [{ term: "asc" }, { groupName: "asc" }, { studentName: "asc" }],
          });
    const archived = stored.map(publicRecord);
    if (!year.isCurrent) return archived;
    const live = await liveAcceptedRecords(await currentTerm());
    const seen = new Set(archived.map((row) => `${row.studentEid}|${row.topicTitle}|${row.term}`));
    return [...archived, ...live.filter((row) => !seen.has(`${row.studentEid}|${row.topicTitle}|${row.term}`))];
  },

  exportRows(records: ReturnType<typeof publicRecord>[], academicYear?: string) {
    return {
      headers: [
        "Academic year",
        "Name",
        "Student EID",
        "Student ID",
        "Project Title",
        "Programme",
        "Course",
        "Term",
        "Group Name",
        "Group Number",
        "Project Supervisor",
      ],
      rows: records.map((row) => [
        academicYear ?? "",
        row.studentName,
        row.studentEid,
        row.studentId ?? "",
        row.topicTitle,
        row.programme,
        row.course,
        row.termLabel,
        row.groupName,
        row.groupNumber ?? "",
        row.supervisorName,
      ]),
    };
  },

  async create() {
    const windows = await settingsService.getWindows();
    if (!windows.yearReady || !windows.term) {
      throw new AppError(400, "Set the academic year on Stage Management before archiving.", "YEAR_REQUIRED");
    }
    if (!windows.sessionEnded || windows.startedRound > 0) {
      throw new AppError(
        400,
        "End the session first. Archive is only available after End Session.",
        "SESSION_OPEN",
      );
    }
    const duplicate = await prisma.archive.findFirst({
      where: { academicYear: windows.academicYear, term: windows.term },
    });
    if (duplicate) {
      throw new AppError(
        400,
        `${formatAcademicYear(windows.academicYear)} ${windows.termLabel} is already archived.`,
        "DUPLICATE_TERM",
      );
    }
    if (windows.pendingCount > 0) {
      throw new AppError(
        400,
        `There ${windows.pendingCount === 1 ? "is still 1 waiting application" : `are still ${windows.pendingCount} waiting applications`}. Accept, reject, or ask the leader to withdraw before archiving.`,
        "PENDING_EXISTS",
      );
    }

    const academicYear = windows.academicYear;
    const term = windows.term;
    const rollback = await captureLiveState(academicYear, term);
    const result = await prisma.$transaction(async (tx) => {
      const archive = await tx.archive.create({
        data: {
          label: `${academicYear} ${termLabel(term)}`,
          academicYear,
          term,
          rollbackJson: JSON.stringify(rollback),
        },
      });
      const accepted = await tx.application.findMany({
        where: { status: "accepted" },
        include: {
          group: { include: { leader: true, members: { include: { user: true } } } },
          topic: { include: { owner: true } },
        },
      });
      const snapshot = accepted.flatMap((row) => {
        const members = membersText(row.group.members);
        return row.group.members.map((member) => ({
          archiveId: archive.id,
          term,
          groupName: row.group.name,
          groupNumber: row.group.groupNumber,
          course: row.group.course,
          programme: row.group.programme,
          topicTitle: row.topic.title,
          topicDescription: row.topic.description,
          supervisorEid: row.topic.owner.eid,
          supervisorName: teacherDisplayName(row.topic.owner.firstName, row.topic.owner.lastName),
          leaderEid: row.group.leader.eid,
          leaderName: personDisplayName(row.group.leader.firstName, row.group.leader.lastName),
          studentEid: member.user.eid,
          studentName: personDisplayName(member.user.firstName, member.user.lastName),
          studentId: member.user.studentId,
          members,
          decidedAt: row.decidedAt,
        }));
      });
      if (snapshot.length > 0) await tx.archiveRecord.createMany({ data: snapshot });
      const studentsRemoved = await tx.user.count({ where: { role: "student" } });
      await tx.application.deleteMany();
      await tx.projectGroup.deleteMany();
      // Keep Topic rows (title, description, owner, visibility) for the next term.
      // Zero each topic’s group quota so used matches allocated 0 after the reset below.
      await tx.topic.updateMany({ data: { groupQuota: 0 } });
      await tx.teacherQuota.updateMany({
        where: { academicYear },
        data: { allocated: 0 },
      });
      // Capstone Add Academic Year: every student account leaves User Management.
      // Sem B leftover students are not kept; staff upload the Summer cohort afterwards.
      await tx.user.deleteMany({ where: { role: "student" } });
      await tx.stage.deleteMany();
      await tx.setting.deleteMany({
        where: {
          OR: [
            { key: STARTED_KEY },
            { key: SESSION_ENDED_KEY },
            { key: { startsWith: MAILED_APPLY_KEY } },
            { key: { startsWith: MAILED_RESULTS_KEY } },
          ],
        },
      });
      if (term === "SUMMER") {
        await tx.setting.deleteMany({ where: { key: { in: [YEAR_KEY, TERM_KEY] } } });
      } else {
        await tx.setting.upsert({
          where: { key: TERM_KEY },
          create: { key: TERM_KEY, value: "SUMMER" },
          update: { value: "SUMMER" },
        });
      }
      logger.info("archive", "Term archived", {
        academicYear,
        term,
        records: snapshot.length,
        studentsRemoved,
      });
      return { academicYear, recordCount: snapshot.length };
    });
    settingsService.invalidate();
    const parts = await yearParts(result.academicYear);
    return publicYear(parts, term === "SUMMER" ? "" : academicYear);
  },

  /**
   * Restore students, groups, applications, stages, and term settings from the snapshot
   * taken at archive time. Blocked once a new cohort or round is live.
   */
  async undo(id: number) {
    const archive = await prisma.archive.findUnique({ where: { id } });
    if (!archive?.rollbackJson) {
      throw new AppError(400, "That archive cannot be undone.", "NO_ROLLBACK");
    }
    let snapshot: LiveSnapshot;
    try {
      snapshot = JSON.parse(archive.rollbackJson) as LiveSnapshot;
    } catch {
      throw new AppError(400, "The archive snapshot is unreadable.", "BAD_ROLLBACK");
    }
    if (snapshot.version !== 1) {
      throw new AppError(400, "That archive snapshot cannot be restored.", "BAD_ROLLBACK");
    }
    const windows = await settingsService.getWindows();
    if (!windows.canUndoArchive || windows.undoArchiveId !== archive.id) {
      throw new AppError(
        400,
        "Undo is only available before you add students or start a new session for the next term.",
        "UNDO_BLOCKED",
      );
    }
    const clash = await prisma.user.findFirst({
      where: { eid: { in: snapshot.students.map((row) => row.eid) } },
    });
    if (clash) {
      throw new AppError(
        400,
        `${clash.eid} already exists in User Management. Remove that account before undoing the archive.`,
        "EID_IN_USE",
      );
    }
    for (const app of snapshot.applications) {
      const topic = await prisma.topic.findUnique({ where: { id: app.topicId } });
      if (!topic) {
        throw new AppError(400, `Topic ${app.topicId} is missing. Topics must stay after archive to undo.`, "TOPIC_MISSING");
      }
    }

    await prisma.$transaction(async (tx) => {
      if (snapshot.students.length > 0) {
        await tx.user.createMany({
          data: snapshot.students.map((row) => ({
            eid: row.eid,
            studentId: row.studentId,
            email: row.email,
            firstName: row.firstName,
            lastName: row.lastName,
            passwordHash: row.passwordHash,
            role: "student" as const,
            programme: row.programme,
            course: row.course,
            mustChangePassword: row.mustChangePassword,
            lastAccess: row.lastAccess ? new Date(row.lastAccess) : null,
            createdAt: new Date(row.createdAt),
            term: row.term ?? snapshot.term,
          })),
        });
      }
      const createdStudents = await tx.user.findMany({
        where: { eid: { in: snapshot.students.map((row) => row.eid) } },
        select: { id: true, eid: true },
      });
      const studentIdByEid = new Map(createdStudents.map((row) => [row.eid, row.id]));
      const groupIdByLeader = new Map<string, number>();
      for (const group of snapshot.groups) {
        const leaderId = studentIdByEid.get(group.leaderEid);
        if (!leaderId) {
          throw new AppError(400, `Could not restore group ${group.name}: leader ${group.leaderEid} is missing.`, "UNDO_FAILED");
        }
        const created = await tx.projectGroup.create({
          data: {
            name: group.name,
            groupNumber: group.groupNumber,
            course: group.course,
            programme: group.programme,
            createdAt: new Date(group.createdAt),
            leaderId,
            members: {
              create: group.members.map((member) => {
                const userId = studentIdByEid.get(member.eid);
                if (!userId) {
                  throw new AppError(400, `Could not restore member ${member.eid}.`, "UNDO_FAILED");
                }
                return {
                  userId,
                  inviteStatus: member.inviteStatus,
                  respondedAt: member.respondedAt ? new Date(member.respondedAt) : null,
                };
              }),
            },
          },
        });
        groupIdByLeader.set(group.leaderEid, created.id);
      }
      for (const app of snapshot.applications) {
        const groupId = groupIdByLeader.get(app.leaderEid);
        if (!groupId) {
          throw new AppError(400, `Could not restore an application for ${app.leaderEid}.`, "UNDO_FAILED");
        }
        await tx.application.create({
          data: {
            groupId,
            topicId: app.topicId,
            round: app.round,
            status: app.status,
            placedByStaff: app.placedByStaff,
            createdAt: new Date(app.createdAt),
            decidedAt: app.decidedAt ? new Date(app.decidedAt) : null,
          },
        });
      }
      for (const topic of snapshot.topicQuotas) {
        await tx.topic.update({ where: { id: topic.id }, data: { groupQuota: topic.groupQuota } });
      }
      for (const quota of snapshot.teacherQuotas) {
        await tx.teacherQuota.upsert({
          where: { academicYear_teacherId: { academicYear: snapshot.academicYear, teacherId: quota.teacherId } },
          create: {
            academicYear: snapshot.academicYear,
            teacherId: quota.teacherId,
            allocated: quota.allocated,
            status: quota.status,
          },
          update: { allocated: quota.allocated, status: quota.status },
        });
      }
      await tx.stage.deleteMany();
      if (snapshot.stages.length > 0) {
        await tx.stage.createMany({
          data: snapshot.stages.map((row) => ({
            round: row.round,
            code: row.code,
            description: row.description,
            sortOrder: row.sortOrder,
            startDate: row.startDate ? new Date(row.startDate) : null,
            endDate: row.endDate ? new Date(row.endDate) : null,
          })),
        });
      }
      await tx.setting.deleteMany({
        where: {
          OR: [
            { key: { in: [YEAR_KEY, TERM_KEY, STARTED_KEY, SESSION_ENDED_KEY] } },
            { key: { startsWith: MAILED_APPLY_KEY } },
            { key: { startsWith: MAILED_RESULTS_KEY } },
          ],
        },
      });
      if (snapshot.settings.length > 0) {
        await tx.setting.createMany({ data: snapshot.settings });
      }
      await tx.archive.delete({ where: { id: archive.id } });
    });
    settingsService.invalidate();
    logger.info("archive", "Term archive undone", {
      academicYear: snapshot.academicYear,
      term: snapshot.term,
      students: snapshot.students.length,
      groups: snapshot.groups.length,
    });
    return settingsService.getWindows();
  },

  async importHistorical(academicYearRaw: unknown, csv: string) {
    const year = parseAcademicYear(academicYearRaw);
    if (!year) throw new AppError(400, "Enter an academic year such as 2025 - 2026.", "BAD_YEAR");
    const liveYear = await currentYear();
    if (year === liveYear) {
      throw new AppError(400, "Upload a previous year, not the year that is currently open.", "CURRENT_YEAR");
    }
    const table = parseCsv(csv);
    const header = (table[0] ?? []).map((cell) => cell.trim().toLowerCase().replace(/\s+/g, ""));
    const idx = (name: string) => header.indexOf(name);
    const eidAt = idx("eid");
    const titleAt = idx("projecttitle");
    if (eidAt < 0 || titleAt < 0) {
      throw new AppError(400, "CSV must include eid and projecttitle columns.", "BAD_CSV");
    }
    const rows = table.slice(1);
    let archive = await prisma.archive.findFirst({ where: { academicYear: year, term: "SEM_B" } });
    if (!archive) {
      archive = await prisma.archive.create({
        data: { label: `${year} Sem B`, academicYear: year, term: "SEM_B" },
      });
    }
    const created: number[] = [];
    const errors: string[] = [];
    for (const [index, cells] of rows.entries()) {
      const eid = (cells[eidAt] ?? "").trim();
      const title = (cells[titleAt] ?? "").trim();
      if (!eid || !title) {
        errors.push(`Row ${index + 2}: eid and project title are required.`);
        continue;
      }
      const term = parseTerm(cells[idx("term")] ?? "SEM_B") ?? "SEM_B";
      if (term === "SEM_A") {
        errors.push(`Row ${index + 2}: Sem A is not used on this system.`);
        continue;
      }
      let termArchive = archive;
      if (term !== archive.term) {
        termArchive =
          (await prisma.archive.findFirst({ where: { academicYear: year, term } })) ??
          (await prisma.archive.create({
            data: { label: `${year} ${termLabel(term)}`, academicYear: year, term },
          }));
      }
      const given = (cells[idx("givennames")] ?? cells[idx("firstname")] ?? "").trim();
      const surname = (cells[idx("surname")] ?? cells[idx("lastname")] ?? "").trim();
      const supervisorEid = (cells[idx("supervisoreid")] ?? "").trim();
      const supervisor = supervisorEid
        ? await prisma.user.findUnique({ where: { eid: supervisorEid } })
        : null;
      await prisma.archiveRecord.create({
        data: {
          archiveId: termArchive.id,
          term,
          groupName: (cells[idx("groupname")] ?? "").trim(),
          groupNumber: (cells[idx("groupnumber")] ?? "").trim() || null,
          course: (cells[idx("course")] ?? "").trim(),
          programme: (cells[idx("programme")] ?? "").trim(),
          topicTitle: title,
          topicDescription: "",
          supervisorEid,
          supervisorName: supervisor
            ? teacherDisplayName(supervisor.firstName, supervisor.lastName)
            : supervisorEid,
          leaderEid: eid,
          leaderName: personDisplayName(given, surname),
          studentEid: eid,
          studentName: personDisplayName(given, surname),
          studentId: (cells[idx("studentid")] ?? "").trim() || null,
          members: "",
        },
      });
      created.push(index);
    }
    const parts = await yearParts(year);
    return { archive: publicYear(parts, liveYear), created: created.length, errors };
  },

  async remove(idOrYear: string | number) {
    const year = await this.get(idOrYear);
    const stored = await prisma.archive.count({ where: { academicYear: year.academicYear } });
    if (stored === 0) {
      throw new AppError(400, "There is no stored archive for that year yet.", "NOTHING_TO_DELETE");
    }
    await prisma.archive.deleteMany({ where: { academicYear: year.academicYear } });
    settingsService.invalidate();
    logger.info("archive", "Academic year archive deleted", { academicYear: year.academicYear, wasCurrent: year.isCurrent });
    return { deleted: 1 };
  },
};
