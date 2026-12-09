/**
 * Catalog of research-project course codes. Staff add codes on Course Management.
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
    const value = normalizeCode(code);
    if (!value) {
      throw new AppError(400, "Enter a course code.", "COURSE_REQUIRED");
    }
    const existing = await prisma.studyCourse.findFirst({ where: { code: { equals: value } } });
    if (existing) throw new AppError(400, "That course code is already on the list.", "DUPLICATE_COURSE");
    const row = await prisma.studyCourse.create({ data: { code: value } });
    return { id: row.id, code: row.code, createdAt: row.createdAt.toISOString() };
  },

  /** Blocked while any user still has this course code stored. */
  async remove(id: number) {
    const row = await prisma.studyCourse.findUnique({ where: { id } });
    if (!row) throw new AppError(404, "Course not found.", "NOT_FOUND");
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
      throw new AppError(400, "Add at least one course under Course Management first.", "NO_COURSES");
    }
    const value = normalizeCode(raw ?? "");
    if (!value) {
      throw new AppError(400, "Choose a course from Course Management.", "COURSE_REQUIRED");
    }
    const match = items.find((row) => row.code.toLowerCase() === value.toLowerCase());
    if (!match) {
      throw new AppError(
        400,
        "Choose a course from the list. Add it under Course Management first.",
        "COURSE_UNKNOWN",
      );
    }
    return match;
  },
};
