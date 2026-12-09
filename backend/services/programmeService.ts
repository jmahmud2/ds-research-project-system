/**
 * Catalog of master's programmes. Staff add names on Programme Management.
 */
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";

function normalizeName(raw: string) {
  return raw.trim().replace(/\s+/g, " ");
}

export const programmeService = {
  async list() {
    await this.ensureSeeded();
    const items = await prisma.studyProgramme.findMany({ orderBy: { name: "asc" } });
    return items.map((row) => ({ id: row.id, name: row.name, createdAt: row.createdAt.toISOString() }));
  },

  async names() {
    const items = await this.list();
    return items.map((row) => row.name);
  },

  /** First-run only. After that, staff own the list; extra programmes are never auto-created. */
  async ensureSeeded() {
    const count = await prisma.studyProgramme.count();
    if (count > 0) return;
    await prisma.studyProgramme.createMany({ data: [{ name: "MSDS" }, { name: "MSAIFS" }] });
  },

  async create(name: string) {
    const value = normalizeName(name);
    if (!value) throw new AppError(400, "Enter a programme name.", "PROGRAMME_REQUIRED");
    const existing = await prisma.studyProgramme.findFirst({ where: { name: { equals: value } } });
    if (existing) throw new AppError(400, "That programme is already on the list.", "DUPLICATE_PROGRAMME");
    const row = await prisma.studyProgramme.create({ data: { name: value } });
    return { id: row.id, name: row.name, createdAt: row.createdAt.toISOString() };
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
