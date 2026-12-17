/**
 * Catalog of research-project course codes. Staff type the code on Programme Management;
 * this table stays in sync so users and topics can resolve a course.
 * The first run seeds DSC6002 (MSDS) and DSC6022 (MSAIFS).
 */
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";

function normalizeCode(raw: string) {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export const courseService = {
  async list() {
    await this.ensureSeeded();
    const items = await prisma.studyCourse.findMany({ orderBy: { code: "asc" } });
    return items.map((row) => ({ id: row.id, code: row.code, createdAt: row.createdAt.toISOString() }));
  },

  async codes() {
    const items = await this.list();
    return items.map((row) => row.code);
  },

  /** First-run only. After that, staff own the list; extra codes are never auto-created. */
  async ensureSeeded() {
    const count = await prisma.studyCourse.count();
    if (count > 0) return;
    await prisma.studyCourse.createMany({ data: [{ code: "DSC6002" }, { code: "DSC6022" }] });
  },

  async create(code: string) {
    return this.ensure(code);
  },

  /** Create the course row if it is not already on the list. */
  async ensure(code: string) {
    const value = normalizeCode(code);
    if (!value) {
      throw new AppError(400, "Enter a course code.", "COURSE_REQUIRED");
    }
    const existing = await prisma.studyCourse.findFirst({ where: { code: { equals: value } } });
    if (existing) return { id: existing.id, code: existing.code, createdAt: existing.createdAt.toISOString() };
    const row = await prisma.studyCourse.create({ data: { code: value } });
    return { id: row.id, code: row.code, createdAt: row.createdAt.toISOString() };
  },

  /** Drop a code that no programme, student, topic, or group still uses. */
  async pruneIfUnused(code: string) {
    const value = normalizeCode(code);
    if (!value) return;
    const linked = await prisma.studyProgramme.count({ where: { courseCode: value } });
    const users = await prisma.user.count({ where: { course: value } });
    const topics = await prisma.topic.count({ where: { course: value } });
    const groups = await prisma.projectGroup.count({ where: { course: value } });
    if (linked + users + topics + groups > 0) return;
    await prisma.studyCourse.deleteMany({ where: { code: value } });
  },

  /** Blocked while any user still has this course code, or a programme is locked to it. */
  async remove(id: number) {
    const row = await prisma.studyCourse.findUnique({ where: { id } });
    if (!row) throw new AppError(404, "Course not found.", "NOT_FOUND");
    const linked = await prisma.studyProgramme.count({ where: { courseCode: row.code } });
    if (linked > 0) {
      throw new AppError(
        400,
        "A programme is still locked to this course. Change it under Programme Management first.",
        "COURSE_ASSIGNED",
      );
    }
    const inUse = await prisma.user.count({ where: { course: row.code } });
    if (inUse > 0) {
      throw new AppError(
        400,
        "Students are still on this course. Move or remove them in User Management first.",
        "COURSE_IN_USE",
      );
    }
    await prisma.studyCourse.delete({ where: { id } });
    return { deleted: 1 };
  },

  /** Maps a typed/imported code onto the catalog. Unknown codes are rejected rather than created. */
  async resolve(raw?: string | null) {
    const items = await this.list();
    if (items.length === 0) {
      throw new AppError(400, "Add at least one programme with a course under Programme Management first.", "NO_COURSES");
    }
    const value = normalizeCode(raw ?? "");
    if (!value) {
      throw new AppError(400, "Choose a course from Programme Management.", "COURSE_REQUIRED");
    }
    const match = items.find((row) => row.code.toLowerCase() === value.toLowerCase());
    if (!match) {
      throw new AppError(
        400,
        "Choose a course from Programme Management.",
        "COURSE_UNKNOWN",
      );
    }
    return match;
  },
};
