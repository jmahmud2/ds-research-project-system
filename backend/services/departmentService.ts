/**
 * Catalog of departments professors may belong to.
 * User home department and other-department supervisors pick from this list.
 */
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";

export const DEFAULT_DEPARTMENT = "Data Science";

function normalizeName(raw: string) {
  return raw.trim().replace(/\s+/g, " ");
}

export const departmentService = {
  async list() {
    await this.ensureSeeded();
    const items = await prisma.participatingDepartment.findMany({ orderBy: { name: "asc" } });
    return items.map((row) => ({ id: row.id, name: row.name, createdAt: row.createdAt.toISOString() }));
  },

  async names() {
    const items = await this.list();
    return items.map((row) => row.name);
  },

  async ensureSeeded() {
    const count = await prisma.participatingDepartment.count();
    if (count > 0) return;
    await prisma.participatingDepartment.create({ data: { name: DEFAULT_DEPARTMENT } });
  },

  async create(name: string) {
    const value = normalizeName(name);
    if (!value) throw new AppError(400, "Enter a department name.", "DEPARTMENT_REQUIRED");
    const existing = await prisma.participatingDepartment.findFirst({
      where: { name: { equals: value } },
    });
    if (existing) throw new AppError(400, "That department is already on the list.", "DUPLICATE_DEPARTMENT");
    try {
      const row = await prisma.participatingDepartment.create({ data: { name: value } });
      return { id: row.id, name: row.name, createdAt: row.createdAt.toISOString() };
    } catch {
      throw new AppError(400, "That department is already on the list.", "DUPLICATE_DEPARTMENT");
    }
  },

  async remove(id: number) {
    const row = await prisma.participatingDepartment.findUnique({ where: { id } });
    if (!row) throw new AppError(404, "Department not found.", "NOT_FOUND");
    await prisma.participatingDepartment.delete({ where: { id } });
    return { deleted: 1 };
  },

  /** Resolve a typed or selected name against the participating list. */
  async resolve(raw?: string | null) {
    const names = await this.names();
    const trimmed = normalizeName(raw ?? "");
    if (trimmed) {
      const match = names.find((name) => name.toLowerCase() === trimmed.toLowerCase());
      if (match) return match;
      throw new AppError(
        400,
        "Choose a participating department. Add it under Participating Departments first.",
        "DEPARTMENT_UNKNOWN",
      );
    }
    const fallback = names.find((name) => name.toLowerCase() === DEFAULT_DEPARTMENT.toLowerCase()) ?? names[0];
    if (!fallback) {
      throw new AppError(400, "Add at least one participating department first.", "NO_DEPARTMENTS");
    }
    return fallback;
  },
};
