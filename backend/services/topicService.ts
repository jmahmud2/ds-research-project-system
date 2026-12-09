/**
 * Faculty topics. Professors create and edit them only while topic collection is open.
 * Students see a topic only when it is marked visible and applications are open.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { teacherDisplayName } from "../utils/names.js";
import { settingsService } from "./settingsService.js";

const include = { owner: true } as const;

type TopicRow = Prisma.TopicGetPayload<{ include: typeof include }>;

function shape(topic: TopicRow, counts: { accepted: number; pending: number }) {
  return {
    id: topic.id,
    title: topic.title,
    description: topic.description,
    remarks: topic.remarks,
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
    throw new AppError(400, "Topic collection is closed. Ask staff if you still need to post a topic.", "TOPICS_CLOSED");
  }
}

export const topicService = {
  async list(filter: { ownerId?: number; visibleOnly?: boolean }) {
    const where: Prisma.TopicWhereInput = {};
    if (filter.ownerId) where.ownerId = filter.ownerId;
    if (filter.visibleOnly) where.visibleToStudents = true;
    const rows = await prisma.topic.findMany({ where, include, orderBy: { createdAt: "desc" } });
    const counts = await countsFor(rows.map((row) => row.id));
    return rows.map((row) => shape(row, counts.get(row.id) ?? { accepted: 0, pending: 0 }));
  },

  async create(
    ownerId: number,
    input: { title: string; description: string; remarks?: string | null; groupQuota: number; visibleToStudents?: boolean },
  ) {
    await requireCollectionOpen();
    const owner = await prisma.user.findUnique({ where: { id: ownerId } });
    if (!owner || owner.role !== "teacher") {
      throw new AppError(400, "Only a professor can post a topic.", "NOT_PROFESSOR");
    }
    const title = input.title.trim();
    const description = input.description.trim();
    if (!title || !description) throw new AppError(400, "Title and description are required.", "FIELDS_REQUIRED");
    const groupQuota = Math.floor(Number(input.groupQuota));
    if (!Number.isFinite(groupQuota) || groupQuota < 1) {
      throw new AppError(400, "Group quota must be at least 1.", "BAD_QUOTA");
    }
    const topic = await prisma.topic.create({
      data: {
        ownerId,
        title,
        description,
        remarks: input.remarks?.trim() || null,
        groupQuota,
        visibleToStudents: Boolean(input.visibleToStudents),
      },
      include,
    });
    return shape(topic, { accepted: 0, pending: 0 });
  },

  async update(
    ownerId: number,
    topicId: number,
    input: { title?: string; description?: string; remarks?: string | null; groupQuota?: number; visibleToStudents?: boolean },
  ) {
    await requireCollectionOpen();
    const existing = await prisma.topic.findFirst({ where: { id: topicId, ownerId } });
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
    }
    const topic = await prisma.topic.update({
      where: { id: topicId },
      data: {
        title,
        description,
        remarks: input.remarks === undefined ? existing.remarks : input.remarks?.trim() || null,
        groupQuota,
        visibleToStudents: input.visibleToStudents === undefined ? existing.visibleToStudents : Boolean(input.visibleToStudents),
      },
      include,
    });
    const counts = await countsFor([topic.id]);
    return shape(topic, counts.get(topic.id) ?? { accepted: 0, pending: 0 });
  },

  async remove(ownerId: number, topicId: number) {
    await requireCollectionOpen();
    const existing = await prisma.topic.findFirst({ where: { id: topicId, ownerId } });
    if (!existing) throw new AppError(404, "Topic not found.", "NOT_FOUND");
    const used = await prisma.application.count({ where: { topicId } });
    if (used > 0) {
      throw new AppError(400, "Groups have already applied to this topic. It cannot be removed.", "TOPIC_IN_USE");
    }
    await prisma.topic.delete({ where: { id: topicId } });
    return { deleted: 1 };
  },
};
