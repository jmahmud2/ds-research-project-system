/**
 * Faculty topics. Professors create and edit them only while topic collection is open.
 * Staff can add a topic for a professor at any time (same as Capstone staff Add Project).
 * Students see a topic only when it is marked visible, applications are open, and it matches their programme.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../database/index.js";
import type { SessionUser } from "../types/session.js";
import { parseCsv } from "../utils/csv.js";
import { AppError } from "../utils/errors.js";
import { teacherDisplayName } from "../utils/names.js";
import { wasRejectedFromTopic } from "../utils/quota.js";
import { resolveTopicAudience } from "../utils/topicAudience.js";
import { quotaService } from "./quotaService.js";
import { settingsService } from "./settingsService.js";

const include = {
  owner: { select: { id: true, eid: true, firstName: true, lastName: true, department: true } },
} as const;

type TopicRow = Prisma.TopicGetPayload<{ include: typeof include }>;

function shape(topic: TopicRow, counts: { accepted: number; pending: number }) {
  return {
    id: topic.id,
    title: topic.title,
    description: topic.description,
    remarks: topic.remarks,
    programme: topic.programme,
    course: topic.course,
    groupQuota: topic.groupQuota,
    visibleToStudents: topic.visibleToStudents,
    acceptedCount: counts.accepted,
    pendingCount: counts.pending,
    spotsLeft: Math.max(0, topic.groupQuota - counts.accepted - counts.pending),
    createdAt: topic.createdAt.toISOString(),
    owner: {
      id: topic.owner.id,
      eid: topic.owner.eid,
      name: teacherDisplayName(topic.owner.firstName, topic.owner.lastName),
      department: topic.owner.department,
    },
  };
}

async function countsFor(ids: number[]) {
  const rows = await prisma.application.groupBy({
    by: ["topicId", "status"],
    where: { topicId: { in: ids }, status: { in: ["accepted", "pending"] } },
    _count: { _all: true },
  });
  const map = new Map<number, { accepted: number; pending: number }>();
  for (const id of ids) map.set(id, { accepted: 0, pending: 0 });
  for (const row of rows) {
    const current = map.get(row.topicId) ?? { accepted: 0, pending: 0 };
    if (row.status === "accepted") current.accepted = row._count._all;
    if (row.status === "pending") current.pending = row._count._all;
    map.set(row.topicId, current);
  }
  return map;
}

async function requireCollectionOpen() {
  if (!(await settingsService.topicsOpen())) {
    throw new AppError(400, "The topic-entry stage is not open today. Ask staff to set those dates.", "TOPICS_CLOSED");
  }
}

export const topicService = {
  async get(actor: { id: number; role: string }, topicId: number) {
    if (actor.role === "student") {
      if (!(await settingsService.applicationsOpen())) {
        throw new AppError(404, "Topic not found.", "NOT_FOUND");
      }
      const membership = await prisma.groupMember.findUnique({ where: { userId: actor.id } });
      const studentIds = membership
        ? (
            await prisma.groupMember.findMany({
              where: { groupId: membership.groupId },
              select: { userId: true },
            })
          ).map((row) => row.userId)
        : [actor.id];
      const student = await prisma.user.findUnique({ where: { id: actor.id }, select: { programme: true, course: true } });
      const visible = await this.list({
        visibleOnly: true,
        studentIds,
        programme: student?.programme,
        course: student?.course,
      });
      const topic = visible.find((row) => row.id === topicId);
      if (!topic) throw new AppError(404, "Topic not found.", "NOT_FOUND");
      return topic;
    }
    const existing = await prisma.topic.findFirst({
      where: actor.role === "staff" ? { id: topicId } : { id: topicId, ownerId: actor.id },
      include,
    });
    if (!existing) throw new AppError(404, "Topic not found.", "NOT_FOUND");
    const counts = await countsFor([existing.id]);
    return shape(existing, counts.get(existing.id) ?? { accepted: 0, pending: 0 });
  },

  async list(filter: {
    ownerId?: number;
    visibleOnly?: boolean;
    studentIds?: number[];
    programme?: string | null;
    course?: string | null;
  }) {
    const where: Prisma.TopicWhereInput = {};
    if (filter.ownerId) where.ownerId = filter.ownerId;
    if (filter.visibleOnly) {
      where.visibleToStudents = true;
      const hiddenOwners = await quotaService.inactiveTeacherIds();
      if (hiddenOwners.length) where.ownerId = { notIn: hiddenOwners };
      const programme = filter.programme?.trim() ?? "";
      const course = filter.course?.trim() ?? "";
      if (!programme) return [];
      where.programme = programme;
      if (course) where.course = course;
    }
    const rows = await prisma.topic.findMany({ where, include, orderBy: { createdAt: "desc" } });
    const counts = await countsFor(rows.map((row) => row.id));
    const shaped = rows.map((row) => shape(row, counts.get(row.id) ?? { accepted: 0, pending: 0 }));
    if (!filter.visibleOnly) return shaped;
    const studentIds = filter.studentIds ?? [];
    const visible = [];
    for (const topic of shaped) {
      if (topic.spotsLeft < 1) continue;
      if (studentIds.length && (await wasRejectedFromTopic(topic.id, studentIds))) continue;
      visible.push(topic);
    }
    return visible;
  },

  /** Professors wait for topic-entry. Staff skip that gate (and skip quota if no year is set). */
  async create(
    actor: { id: number; role: string; eid: string },
    input: {
      title: string;
      description: string;
      remarks?: string | null;
      groupQuota: number;
      visibleToStudents?: boolean;
      ownerEid?: string;
      programme: string;
      course: string;
    },
  ) {
    if (actor.role === "teacher") await requireCollectionOpen();
    const ownerEid = actor.role === "teacher" ? actor.eid : input.ownerEid?.trim();
    if (!ownerEid) throw new AppError(400, "Professor (topic owner) is required.", "INVALID_OWNER");
    const owner = await prisma.user.findUnique({ where: { eid: ownerEid } });
    if (!owner || owner.role !== "teacher") {
      throw new AppError(400, "Topic owner must be a professor.", "INVALID_OWNER");
    }
    const title = input.title.trim();
    const description = input.description.trim();
    if (!title || !description) throw new AppError(400, "Title and description are required.", "FIELDS_REQUIRED");
    const groupQuota = Math.floor(Number(input.groupQuota));
    if (!Number.isFinite(groupQuota) || groupQuota < 1) {
      throw new AppError(400, "Group quota must be at least 1.", "BAD_QUOTA");
    }
    const ownerActive = await quotaService.isTeacherActive(owner.id);
    if (actor.role === "teacher" && !ownerActive) {
      throw new AppError(400, "Inactive professors cannot add topics this year.", "TEACHER_INACTIVE");
    }
    if (actor.role === "teacher") {
      await quotaService.assertTeacherTopicQuota(owner.id, groupQuota);
    } else {
      await quotaService.assertTeacherTopicQuotaIfYearSet(owner.id, groupQuota);
    }
    const audience = await resolveTopicAudience(input.programme, input.course);
    const topic = await prisma.topic.create({
      data: {
        ownerId: owner.id,
        title,
        description,
        remarks: input.remarks?.trim() || null,
        programme: audience.programme,
        course: audience.course,
        groupQuota,
        visibleToStudents: Boolean(input.visibleToStudents) && ownerActive,
      },
      include,
    });
    return shape(topic, { accepted: 0, pending: 0 });
  },

  async update(
    actor: { id: number; role: string },
    topicId: number,
    input: {
      title?: string;
      description?: string;
      remarks?: string | null;
      groupQuota?: number;
      visibleToStudents?: boolean;
      programme?: string;
      course?: string;
    },
  ) {
    if (actor.role === "teacher") await requireCollectionOpen();
    const existing = await prisma.topic.findFirst({
      where: actor.role === "staff" ? { id: topicId } : { id: topicId, ownerId: actor.id },
    });
    if (!existing) throw new AppError(404, "Topic not found.", "NOT_FOUND");
    const title = input.title === undefined ? existing.title : input.title.trim();
    const description = input.description === undefined ? existing.description : input.description.trim();
    if (!title || !description) throw new AppError(400, "Title and description are required.", "FIELDS_REQUIRED");
    let groupQuota = existing.groupQuota;
    if (input.groupQuota !== undefined) {
      groupQuota = Math.floor(Number(input.groupQuota));
      if (!Number.isFinite(groupQuota) || groupQuota < 1) {
        throw new AppError(400, "Group quota must be at least 1.", "BAD_QUOTA");
      }
      const taken = await prisma.application.count({
        where: { topicId, status: { in: ["accepted", "pending"] } },
      });
      if (groupQuota < taken) {
        throw new AppError(
          400,
          `This topic already has ${taken} waiting or accepted group${taken === 1 ? "" : "s"}. Set the quota at least that high.`,
          "QUOTA_TOO_SMALL",
        );
      }
      if (actor.role === "teacher") {
        await quotaService.assertTeacherTopicQuota(existing.ownerId, groupQuota, existing.id, existing.groupQuota);
      } else {
        await quotaService.assertTeacherTopicQuotaIfYearSet(
          existing.ownerId,
          groupQuota,
          existing.id,
          existing.groupQuota,
        );
      }
    }
    const audience =
      input.programme === undefined && input.course === undefined
        ? { programme: existing.programme, course: existing.course }
        : await resolveTopicAudience(input.programme ?? existing.programme, input.course ?? existing.course);
    const topic = await prisma.topic.update({
      where: { id: topicId },
      data: {
        title,
        description,
        remarks: input.remarks === undefined ? existing.remarks : input.remarks?.trim() || null,
        programme: audience.programme,
        course: audience.course,
        groupQuota,
        visibleToStudents: input.visibleToStudents === undefined ? existing.visibleToStudents : Boolean(input.visibleToStudents),
      },
      include,
    });
    const counts = await countsFor([topic.id]);
    return shape(topic, counts.get(topic.id) ?? { accepted: 0, pending: 0 });
  },

  async remove(actor: { id: number; role: string }, topicId: number) {
    const existing = await prisma.topic.findFirst({
      where: actor.role === "staff" ? { id: topicId } : { id: topicId, ownerId: actor.id },
    });
    if (!existing) throw new AppError(404, "Topic not found.", "NOT_FOUND");
    const accepted = await prisma.application.count({ where: { topicId, status: "accepted" } });
    if (accepted > 0) {
      throw new AppError(
        400,
        "A group is already accepted on this topic. It cannot be removed.",
        "TOPIC_IN_USE",
      );
    }
    await prisma.application.deleteMany({ where: { topicId } });
    await prisma.topic.delete({ where: { id: topicId } });
    return { deleted: 1 };
  },

  async removeMany(actor: { id: number; role: string }, ids: number[]) {
    const unique = [...new Set(ids.filter((id) => Number.isFinite(id)))];
    if (unique.length === 0) return { deleted: 0 };
    const where = actor.role === "staff" ? { id: { in: unique } } : { id: { in: unique }, ownerId: actor.id };
    const rows = await prisma.topic.findMany({ where, select: { id: true } });
    const topicIds = rows.map((row) => row.id);
    if (topicIds.length === 0) return { deleted: 0 };
    const blocked = await prisma.application.findFirst({
      where: { topicId: { in: topicIds }, status: "accepted" },
    });
    if (blocked) {
      throw new AppError(
        400,
        "A group is already accepted on one of these topics. They cannot be removed.",
        "TOPIC_IN_USE",
      );
    }
    await prisma.application.deleteMany({ where: { topicId: { in: topicIds } } });
    const result = await prisma.topic.deleteMany({ where: { id: { in: topicIds } } });
    return { deleted: result.count };
  },

  async setVisibility(ids: number[], visible: boolean) {
    const unique = [...new Set(ids.filter((id) => Number.isFinite(id)))];
    if (unique.length === 0) return { updated: 0 };
    await prisma.topic.updateMany({ where: { id: { in: unique } }, data: { visibleToStudents: visible } });
    return { updated: unique.length };
  },

  /** Staff bulk-create; per-row errors are returned instead of aborting the whole file. */
  async importCsv(actor: SessionUser, text: string) {
    const rows = parseCsv(text);
    if (rows.length < 2) return { created: 0, errors: [] as string[] };
    const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, ""));
    const errors: string[] = [];
    let created = 0;
    for (let i = 1; i < rows.length; i++) {
      const cols = rows[i];
      const row: Record<string, string> = {};
      header.forEach((h, index) => {
        row[h] = cols[index] ?? "";
      });
      try {
        const visibleRaw = (row.visibletostudents || row.visible || row.state || "").trim().toLowerCase();
        await this.create(actor, {
          ownerEid: row.ownereid || row.supervisoreid || row.teacherid,
          title: row.title,
          description: row.description,
          remarks: row.remarks || undefined,
          groupQuota: row.groupquota ? Number(row.groupquota) : 1,
          visibleToStudents: ["show", "true", "1", "yes"].includes(visibleRaw),
          programme: row.programme,
          course: row.course || row.coursecode,
        });
        created += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Invalid row";
        errors.push(`Row ${i + 1}: ${message}`);
      }
    }
    return { created, errors };
  },

  exportRows(topics: ReturnType<typeof shape>[]) {
    return {
      headers: [
        "Title",
        "Programme",
        "Course",
        "Professor",
        "Professor EID",
        "Group Quota",
        "Remaining Vacancy",
        "State",
        "Description",
      ],
      rows: topics.map((topic) => [
        topic.title,
        topic.programme,
        topic.course,
        topic.owner.name,
        topic.owner.eid,
        topic.groupQuota,
        topic.spotsLeft,
        topic.visibleToStudents ? "Show" : "Hide",
        topic.description,
      ]),
    };
  },
};
