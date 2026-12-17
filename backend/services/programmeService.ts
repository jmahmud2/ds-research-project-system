/**
 * Catalog of master's programmes. Staff set the name, locked course, and group size on Programme Management.
 */
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { courseService } from "./courseService.js";

function normalizeName(raw: string) {
  return raw.trim().replace(/\s+/g, " ");
}

function publicProgramme(row: {
  id: number;
  name: string;
  courseCode: string;
  groupMin: number;
  groupMax: number;
  createdAt: Date;
}) {
  return {
    id: row.id,
    name: row.name,
    courseCode: row.courseCode,
    groupMin: row.groupMin,
    groupMax: row.groupMax,
    createdAt: row.createdAt.toISOString(),
  };
}

function parseGroupSize(minRaw: number, maxRaw: number) {
  const groupMin = Math.trunc(minRaw);
  const groupMax = Math.trunc(maxRaw);
  if (groupMin < 2 || groupMax > 20 || groupMin > groupMax) {
    throw new AppError(400, "Group size must be between 2 and 20, with min no greater than max.", "BAD_GROUP_SIZE");
  }
  return { groupMin, groupMax };
}

async function assertCourseFree(courseCode: string, exceptId?: number) {
  const other = await prisma.studyProgramme.findFirst({
    where: { courseCode, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
  });
  if (other) {
    throw new AppError(
      400,
      `${courseCode} is already locked to ${other.name}. Each course can belong to only one programme.`,
      "COURSE_IN_USE",
    );
  }
}

export const programmeService = {
  async list() {
    await this.ensureSeeded();
    const items = await prisma.studyProgramme.findMany({ orderBy: { name: "asc" } });
    return items.map(publicProgramme);
  },

  async names() {
    const items = await this.list();
    return items.map((row) => row.name);
  },

  /** First-run only. After that, staff own the list and the course pairing. */
  async ensureSeeded() {
    const count = await prisma.studyProgramme.count();
    if (count === 0) {
      await prisma.studyProgramme.createMany({
        data: [
          { name: "MSDS", courseCode: "DSC6002", groupMin: 5, groupMax: 5 },
          { name: "MSAIFS", courseCode: "DSC6022", groupMin: 4, groupMax: 5 },
        ],
      });
      await courseService.ensure("DSC6002");
      await courseService.ensure("DSC6022");
      return;
    }
    const seeds = [
      { name: "MSDS", courseCode: "DSC6002", groupMin: 5, groupMax: 5 },
      { name: "MSAIFS", courseCode: "DSC6022", groupMin: 4, groupMax: 5 },
    ];
    for (const seed of seeds) {
      const row = await prisma.studyProgramme.findUnique({ where: { name: seed.name } });
      if (row && !row.courseCode) {
        await prisma.studyProgramme.update({
          where: { id: row.id },
          data: { courseCode: seed.courseCode, groupMin: seed.groupMin, groupMax: seed.groupMax },
        });
      }
    }
  },

  async create(input: { name: string; courseCode: string; groupMin: number; groupMax: number }) {
    const value = normalizeName(input.name);
    if (!value) throw new AppError(400, "Enter a programme name.", "PROGRAMME_REQUIRED");
    const existing = await prisma.studyProgramme.findFirst({ where: { name: { equals: value } } });
    if (existing) throw new AppError(400, "That programme is already on the list.", "DUPLICATE_PROGRAMME");
    const course = await courseService.ensure(input.courseCode);
    await assertCourseFree(course.code);
    const size = parseGroupSize(input.groupMin, input.groupMax);
    const row = await prisma.studyProgramme.create({
      data: { name: value, courseCode: course.code, groupMin: size.groupMin, groupMax: size.groupMax },
    });
    return publicProgramme(row);
  },

  /**
   * Change the locked course or group size. When the course changes, students, topics, and groups
   * on this programme that still have the old code are moved to the new one unless retarget is false.
   */
  async update(
    id: number,
    input: { courseCode: string; groupMin: number; groupMax: number; retarget?: boolean },
  ) {
    const row = await prisma.studyProgramme.findUnique({ where: { id } });
    if (!row) throw new AppError(404, "Programme not found.", "NOT_FOUND");
    const course = await courseService.ensure(input.courseCode);
    await assertCourseFree(course.code, id);
    const size = parseGroupSize(input.groupMin, input.groupMax);
    const oldCourse = row.courseCode;
    const updated = await prisma.studyProgramme.update({
      where: { id },
      data: { courseCode: course.code, groupMin: size.groupMin, groupMax: size.groupMax },
    });
    const shouldRetarget = input.retarget !== false && oldCourse.toUpperCase() !== course.code.toUpperCase();
    if (shouldRetarget) {
      const userWhere = oldCourse
        ? { programme: row.name, OR: [{ course: oldCourse }, { course: "" }, { course: null }] }
        : { programme: row.name };
      await prisma.user.updateMany({ where: userWhere, data: { course: course.code } });
      await prisma.topic.updateMany({
        where: oldCourse
          ? { programme: row.name, OR: [{ course: oldCourse }, { course: "" }] }
          : { programme: row.name },
        data: { course: course.code },
      });
      await prisma.projectGroup.updateMany({
        where: oldCourse ? { programme: row.name, course: oldCourse } : { programme: row.name },
        data: { course: course.code },
      });
      if (oldCourse) await courseService.pruneIfUnused(oldCourse);
    }
    return publicProgramme(updated);
  },

  /** Blocked while any user still has this programme name stored. */
  async remove(id: number) {
    const row = await prisma.studyProgramme.findUnique({ where: { id } });
    if (!row) throw new AppError(404, "Programme not found.", "NOT_FOUND");
    const inUse = await prisma.user.count({ where: { programme: row.name } });
    if (inUse > 0) {
      throw new AppError(
        400,
        "Students are still on this programme. Move or remove them in User Management first.",
        "PROGRAMME_IN_USE",
      );
    }
    await prisma.studyProgramme.delete({ where: { id } });
    if (row.courseCode) await courseService.pruneIfUnused(row.courseCode);
    return { deleted: 1 };
  },

  /** Maps a typed/imported name onto the catalog. Unknown names are rejected rather than created. */
  async resolve(raw?: string | null) {
    const items = await this.list();
    if (items.length === 0) {
      throw new AppError(400, "Add at least one programme under Programme Management first.", "NO_PROGRAMMES");
    }
    const value = normalizeName(raw ?? "");
    if (!value) {
      throw new AppError(400, "Choose a programme from Programme Management.", "PROGRAMME_REQUIRED");
    }
    const match = items.find((row) => row.name.toLowerCase() === value.toLowerCase());
    if (!match) {
      throw new AppError(
        400,
        "Choose a programme from the list. Add it under Programme Management first.",
        "PROGRAMME_UNKNOWN",
      );
    }
    return match;
  },
};
