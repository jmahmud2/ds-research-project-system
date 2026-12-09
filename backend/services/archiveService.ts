/**
 * One archive row per academic year and term. Snapshots accepted groups, then clears live topics,
 * groups, and applications and resets Stage Management (year unset, stage dates cleared).
 */
import type { Term } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { personDisplayName, teacherDisplayName } from "../utils/names.js";
import { formatAcademicYear, termLabel } from "../utils/term.js";
import { membersText } from "./groupService.js";
import { settingsService } from "./settingsService.js";

const YEAR_KEY = "cycle.academicYear";
const TERM_KEY = "cycle.term";

function publicArchive(row: {
  id: number;
  label: string;
  academicYear: string;
  term: Term;
  createdAt: Date;
  _count?: { records: number };
  recordCount?: number;
}) {
  return {
    id: row.id,
    label: row.label,
    academicYear: row.academicYear,
    term: row.term,
    termLabel: termLabel(row.term),
    createdAt: row.createdAt.toISOString(),
    recordCount: row.recordCount ?? row._count?.records ?? 0,
  };
}

function publicRecord(row: {
  id: number;
  groupName: string;
  course: string;
  programme: string;
  topicTitle: string;
  topicDescription: string;
  supervisorEid: string;
  supervisorName: string;
  leaderEid: string;
  leaderName: string;
  members: string;
  decidedAt: Date | null;
}) {
  return {
    id: row.id,
    groupName: row.groupName,
    course: row.course,
    programme: row.programme,
    topicTitle: row.topicTitle,
    topicDescription: row.topicDescription,
    supervisorEid: row.supervisorEid,
    supervisorName: row.supervisorName,
    leaderEid: row.leaderEid,
    leaderName: row.leaderName,
    members: row.members,
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
  };
}

export const archiveService = {
  async list() {
    const rows = await prisma.archive.findMany({
      include: { _count: { select: { records: true } } },
      orderBy: [{ academicYear: "desc" }, { createdAt: "desc" }],
    });
    return rows.map((row) => publicArchive(row));
  },

  async get(id: number) {
    const row = await prisma.archive.findUnique({
      where: { id },
      include: { _count: { select: { records: true } } },
    });
    if (!row) throw new AppError(404, "Archive not found.", "NOT_FOUND");
    return publicArchive(row);
  },

  async records(id: number) {
    await this.get(id);
    const rows = await prisma.archiveRecord.findMany({
      where: { archiveId: id },
      orderBy: { groupName: "asc" },
    });
    return rows.map(publicRecord);
  },

  exportRows(records: ReturnType<typeof publicRecord>[], academicYear?: string, term?: string) {
    return {
      headers: [
        "Academic year",
        "Term",
        "Group",
        "Course",
        "Programme",
        "Leader",
        "Leader EID",
        "Members",
        "Topic",
        "Description",
        "Supervisor",
        "Supervisor EID",
        "Decided",
      ],
      rows: records.map((row) => [
        academicYear ?? "",
        term ?? "",
        row.groupName,
        row.course,
        row.programme,
        row.leaderName,
        row.leaderEid,
        row.members,
        row.topicTitle,
        row.topicDescription,
        row.supervisorName,
        row.supervisorEid,
        row.decidedAt ?? "",
      ]),
    };
  },

  async create() {
    const windows = await settingsService.getWindows();
    if (!windows.yearReady || !windows.term) {
      throw new AppError(400, "Set the academic year and term on Stage Management before archiving.", "YEAR_REQUIRED");
    }
    if (windows.topicsOpen || windows.applicationsOpen || windows.selectOpen) {
      throw new AppError(400, "No stage can be open today. Edit the end dates, then archive this term.", "WINDOW_OPEN");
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
    const result = await prisma.$transaction(async (tx) => {
      const archive = await tx.archive.create({
        data: {
          label: `${academicYear} ${termLabel(term)}`,
          academicYear,
          term,
        },
      });
      const accepted = await tx.application.findMany({
        where: { status: "accepted" },
        include: {
          group: { include: { leader: true, members: { include: { user: true } } } },
          topic: { include: { owner: true } },
        },
      });
      if (accepted.length > 0) {
        await tx.archiveRecord.createMany({
          data: accepted.map((row) => ({
            archiveId: archive.id,
            groupName: row.group.name,
            course: row.group.course,
            programme: row.group.programme,
            topicTitle: row.topic.title,
            topicDescription: row.topic.description,
            supervisorEid: row.topic.owner.eid,
            supervisorName: teacherDisplayName(row.topic.owner.firstName, row.topic.owner.lastName),
            leaderEid: row.group.leader.eid,
            leaderName: personDisplayName(row.group.leader.firstName, row.group.leader.lastName),
            members: membersText(row.group.members),
            decidedAt: row.decidedAt,
          })),
        });
      }
      await tx.application.deleteMany();
      await tx.projectGroup.deleteMany();
      await tx.topic.deleteMany();
      await tx.setting.deleteMany({ where: { key: { in: [YEAR_KEY, TERM_KEY] } } });
      await tx.setting.upsert({
        where: { key: "window.topics" },
        create: { key: "window.topics", value: "false" },
        update: { value: "false" },
      });
      await tx.setting.upsert({
        where: { key: "window.applications" },
        create: { key: "window.applications", value: "false" },
        update: { value: "false" },
      });
      logger.info("archive", "Term archived", { academicYear, term, records: accepted.length });
      return publicArchive({ ...archive, recordCount: accepted.length });
    });
    return result;
  },

  async remove(id: number) {
    const row = await prisma.archive.findUnique({ where: { id } });
    if (!row) throw new AppError(404, "Archive not found.", "NOT_FOUND");
    await prisma.archive.delete({ where: { id } });
    return { deleted: 1 };
  },
};
