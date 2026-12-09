/**
 * Shared Prisma client. In `tsx watch` reuse the instance so hot reload does not exhaust MySQL.
 */
import { PrismaClient } from "@prisma/client";
import { logger } from "../utils/logger.js";

const log = [
  { emit: "event" as const, level: "error" as const },
  { emit: "event" as const, level: "warn" as const },
];

type DbClient = PrismaClient<{ log: typeof log }>;

const globalForPrisma = globalThis as unknown as { prisma?: DbClient };

export const prisma: DbClient = globalForPrisma.prisma ?? new PrismaClient({ log });

prisma.$on("error", (event) => {
  logger.error("db", "MySQL / Prisma reported an error", { message: event.message, target: event.target });
});
prisma.$on("warn", (event) => {
  logger.warn("db", event.message, { target: event.target });
});

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
