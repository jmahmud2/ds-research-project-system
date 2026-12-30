/**
 * Supervision quota is groups per term. Archive sets allocated back to 0.
 * Session topic-entry cannot open until every active professor has allocated > 0.
 * Inactive professors' topics are hidden from students.
 */
import { prisma } from "../database/index.js";
import type { SessionUser } from "../types/session.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { teacherDisplayName } from "../utils/names.js";
import { parseAcademicYear } from "../utils/term.js";
import { TemplateName } from "../utils/templateNames.js";
import { notifyUser } from "./notify.js";

const YEAR_KEY = "cycle.academicYear";

export type TeacherQuotaRow = {
  teacherId: number;
  eid: string;
  firstName: string;
  lastName: string;
  displayName: string;
  status: "active" | "inactive";
  allocated: number;
  used: number;
  remaining: number;
  topicCount: number;
  overAllocated: boolean;
  topics: { title: string; groupQuota: number }[];
};

export type QuotaBudget = {
  yearLabel: string;
  allocated: number;
  used: number;
  remaining: number;
  topicCount: number;
  overAllocated: boolean;
  maxForProject: number;
  status: "active" | "inactive";
};

async function currentAcademicYear() {
  const row = await prisma.setting.findUnique({ where: { key: YEAR_KEY } });
  const year = parseAcademicYear(row?.value);
  if (!year) throw new AppError(400, "Set the academic year and term on Stage Management first.", "YEAR_REQUIRED");
  return year;
}

async function usedByTeacher(teacherId: number, excludeTopicId?: number) {
  const agg = await prisma.topic.aggregate({
    where: { ownerId: teacherId, ...(excludeTopicId ? { id: { not: excludeTopicId } } : {}) },
    _sum: { groupQuota: true },
    _count: true,
  });
  return { used: agg._sum.groupQuota ?? 0, topicCount: agg._count };
}

export const quotaService = {
  async getTeacherBudget(
    teacherId: number,
    options?: { excludeTopicId?: number; currentQuota?: number },
  ): Promise<QuotaBudget> {
    const year = parseAcademicYear((await prisma.setting.findUnique({ where: { key: YEAR_KEY } }))?.value);
    const { used, topicCount } = await usedByTeacher(teacherId);
    // No academic year yet: staff can still draft topics. Do not throw YEAR_REQUIRED.
    if (!year) {
      const currentQuota = options?.currentQuota ?? 0;
      return {
        yearLabel: "",
        allocated: 0,
        used,
        remaining: 0,
        topicCount,
        overAllocated: false,
        maxForProject: Math.max(currentQuota, 1),
        status: "active",
      };
    }
    const quota = await prisma.teacherQuota.findUnique({
      where: { academicYear_teacherId: { academicYear: year, teacherId } },
    });
    const allocated = quota?.allocated ?? 0;
    const status = quota?.status ?? "active";
    const usedOthers = options?.excludeTopicId ? (await usedByTeacher(teacherId, options.excludeTopicId)).used : used;
    const currentQuota = options?.currentQuota ?? 0;
    return {
      yearLabel: year,
      allocated,
      used,
      remaining: allocated - used,
      topicCount,
      overAllocated: used > allocated,
      maxForProject: Math.max(currentQuota, allocated - usedOthers),
      status,
    };
  },

  async inactiveTeacherIds() {
    const year = parseAcademicYear((await prisma.setting.findUnique({ where: { key: YEAR_KEY } }))?.value);
    if (!year) return [] as number[];
    const rows = await prisma.teacherQuota.findMany({
      where: { academicYear: year, status: "inactive" },
      select: { teacherId: true },
    });
    return rows.map((row) => row.teacherId);
  },

  async isTeacherActive(teacherId: number) {
    try {
      const budget = await this.getTeacherBudget(teacherId);
      return budget.status === "active";
    } catch {
      return true;
    }
  },

  async hideTopicsForTeachers(teacherIds: number[]) {
    if (teacherIds.length === 0) return;
    await prisma.topic.updateMany({
      where: { ownerId: { in: teacherIds } },
      data: { visibleToStudents: false },
    });
  },

  async missingActiveAllocations(year?: string) {
    const academicYear = year ?? parseAcademicYear((await prisma.setting.findUnique({ where: { key: YEAR_KEY } }))?.value);
    if (!academicYear) return [] as string[];
    const teachers = await prisma.user.findMany({
      where: { role: "teacher" },
      select: { id: true, firstName: true, lastName: true },
    });
    const quotas = await prisma.teacherQuota.findMany({ where: { academicYear } });
    const byTeacher = new Map(quotas.map((row) => [row.teacherId, row]));
    return teachers
      .filter((teacher) => {
        const row = byTeacher.get(teacher.id);
        const status = row?.status ?? "active";
        const allocated = row?.allocated ?? 0;
        return status === "active" && allocated < 1;
      })
      .map((teacher) => teacherDisplayName(teacher.firstName, teacher.lastName));
  },

  async assertSessionQuotasReady() {
    const year = await currentAcademicYear();
    const missing = await this.missingActiveAllocations(year);
    if (missing.length === 0) return;
    logger.warn("quota", "Stage dates blocked: active professors still have zero allocated groups", {
      year,
      missing: missing.join(", "),
    });
    throw new AppError(
      400,
      `Allocate a group quota to every active professor before starting round 1. Missing: ${missing.join(", ")}`,
      "QUOTA_INCOMPLETE",
    );
  },

  async assertTeacherTopicQuota(teacherId: number, nextQuota: number, excludeTopicId?: number, currentQuota = 0) {
    if (nextQuota <= currentQuota) return;
    const budget = await this.getTeacherBudget(teacherId, { excludeTopicId, currentQuota });
    if (nextQuota > budget.maxForProject) {
      throw new AppError(
        400,
        budget.maxForProject <= 0
          ? `No remaining group quota. This professor may supervise ${budget.allocated} group${budget.allocated === 1 ? "" : "s"} this term and already assigned ${budget.used} across topics.`
          : `This topic can take at most ${budget.maxForProject} group${budget.maxForProject === 1 ? "" : "s"}. The professor may supervise ${budget.allocated} group${budget.allocated === 1 ? "" : "s"} this term and already assigned ${budget.used - currentQuota} on other topics.`,
        "TEACHER_QUOTA_EXCEEDED",
      );
    }
  },

  /** Staff may add topics before an academic year exists. Professors still need Stage Management. */
  async assertTeacherTopicQuotaIfYearSet(
    teacherId: number,
    nextQuota: number,
    excludeTopicId?: number,
    currentQuota = 0,
  ) {
    const year = parseAcademicYear((await prisma.setting.findUnique({ where: { key: YEAR_KEY } }))?.value);
    if (!year) return;
    await this.assertTeacherTopicQuota(teacherId, nextQuota, excludeTopicId, currentQuota);
  },

  async remainingAcceptSlots(teacherId: number) {
    const budget = await this.getTeacherBudget(teacherId);
    const accepted = await prisma.application.count({
      where: { status: "accepted", topic: { ownerId: teacherId } },
    });
    return Math.max(0, budget.allocated - accepted);
  },

  async assertCanAcceptGroup(teacherId: number) {
    const remaining = await this.remainingAcceptSlots(teacherId);
    if (remaining < 1) {
      throw new AppError(
        400,
        "No remaining groups in this professor’s allocated supervision quota.",
        "TEACHER_QUOTA_FULL",
      );
    }
  },

  async topicsByTeacher(teacherId?: number) {
    const topics = await prisma.topic.findMany({
      where: teacherId ? { ownerId: teacherId } : {},
      select: { ownerId: true, title: true, groupQuota: true },
      orderBy: { title: "asc" },
    });
    const map = new Map<number, { title: string; groupQuota: number }[]>();
    for (const topic of topics) {
      const list = map.get(topic.ownerId) ?? [];
      list.push({ title: topic.title, groupQuota: topic.groupQuota });
      map.set(topic.ownerId, list);
    }
    return map;
  },

  async listTeacherQuotas(actor: SessionUser) {
    const year = await currentAcademicYear();
    if (actor.role === "teacher") {
      const budget = await this.getTeacherBudget(actor.id);
      const topics = (await this.topicsByTeacher(actor.id)).get(actor.id) ?? [];
      return {
        yearLabel: year,
        teachers: [
          {
            teacherId: actor.id,
            eid: actor.eid,
            firstName: actor.firstName,
            lastName: actor.lastName,
            displayName: teacherDisplayName(actor.firstName, actor.lastName),
            status: budget.status,
            allocated: budget.allocated,
            used: budget.used,
            remaining: budget.remaining,
            topicCount: budget.topicCount,
            overAllocated: budget.overAllocated,
            topics,
          } satisfies TeacherQuotaRow,
        ],
      };
    }
    const teachers = await prisma.user.findMany({
      where: { role: "teacher" },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
    const quotas = await prisma.teacherQuota.findMany({ where: { academicYear: year } });
    const quotaByTeacher = new Map(quotas.map((row) => [row.teacherId, row]));
    const usage = await prisma.topic.groupBy({
      by: ["ownerId"],
      _sum: { groupQuota: true },
      _count: true,
    });
    const usedByOwner = new Map(usage.map((row) => [row.ownerId, { used: row._sum.groupQuota ?? 0, topicCount: row._count }]));
    const topics = await this.topicsByTeacher();
    return {
      yearLabel: year,
      teachers: teachers.map((teacher) => {
        const quotaRow = quotaByTeacher.get(teacher.id);
        const allocated = quotaRow?.allocated ?? 0;
        const usageRow = usedByOwner.get(teacher.id) ?? { used: 0, topicCount: 0 };
        return {
          teacherId: teacher.id,
          eid: teacher.eid,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          displayName: teacherDisplayName(teacher.firstName, teacher.lastName),
          status: quotaRow?.status ?? "active",
          allocated,
          used: usageRow.used,
          remaining: allocated - usageRow.used,
          topicCount: usageRow.topicCount,
          overAllocated: usageRow.used > allocated,
          topics: topics.get(teacher.id) ?? [],
        } satisfies TeacherQuotaRow;
      }),
    };
  },

  async budgetForTeacher(teacherId: number, topicId?: number) {
    if (!topicId) return this.getTeacherBudget(teacherId);
    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic || topic.ownerId !== teacherId) return this.getTeacherBudget(teacherId);
    return this.getTeacherBudget(teacherId, { excludeTopicId: topicId, currentQuota: topic.groupQuota });
  },

  async getQuotaByEid(eid: string, topicId?: number) {
    const teacher = await prisma.user.findUnique({ where: { eid } });
    if (!teacher || teacher.role !== "teacher") {
      throw new AppError(404, "Professor not found", "NOT_FOUND");
    }
    return {
      teacherId: teacher.id,
      eid: teacher.eid,
      displayName: teacherDisplayName(teacher.firstName, teacher.lastName),
      ...(await this.budgetForTeacher(teacher.id, topicId)),
    };
  },

  async saveTeacherQuotas(items: { teacherId: number; allocated: number; status?: "active" | "inactive" }[]) {
    const year = await currentAcademicYear();
    const ids = [...new Set(items.map((item) => item.teacherId))];
    const teachers = await prisma.user.findMany({
      where: { id: { in: ids }, role: "teacher" },
      select: { id: true, eid: true, email: true, firstName: true, lastName: true },
    });
    if (teachers.length !== ids.length) {
      throw new AppError(400, "Every allocation must belong to a professor", "INVALID_TEACHER");
    }
    const previous = await prisma.teacherQuota.findMany({
      where: { academicYear: year, teacherId: { in: ids } },
      select: { teacherId: true, allocated: true, status: true },
    });
    const previousByTeacher = new Map(previous.map((row) => [row.teacherId, row]));
    await prisma.$transaction(
      items.map((item) => {
        const status = item.status ?? previousByTeacher.get(item.teacherId)?.status ?? "active";
        return prisma.teacherQuota.upsert({
          where: { academicYear_teacherId: { academicYear: year, teacherId: item.teacherId } },
          create: { academicYear: year, teacherId: item.teacherId, allocated: item.allocated, status },
          update: { allocated: item.allocated, status },
        });
      }),
    );
    const inactiveIds = items
      .filter((item) => {
        const previousStatus = previousByTeacher.get(item.teacherId)?.status ?? "active";
        return (item.status ?? previousStatus) === "inactive";
      })
      .map((item) => item.teacherId);
    await this.hideTopicsForTeachers(inactiveIds);
    const teacherById = new Map(teachers.map((teacher) => [teacher.id, teacher]));
    for (const item of items) {
      const previousRow = previousByTeacher.get(item.teacherId);
      const status = item.status ?? previousRow?.status ?? "active";
      if (status === "inactive") continue;
      if ((previousRow?.allocated ?? 0) === item.allocated) continue;
      const teacher = teacherById.get(item.teacherId);
      if (!teacher) continue;
      await notifyUser(TemplateName.teacherQuotaAllocated, teacher, {
        allocated: `${item.allocated}`,
        quota: `${item.allocated}`,
        year_label: year,
        year,
      });
    }
    return this.listTeacherQuotas({ role: "staff" } as SessionUser);
  },
};
