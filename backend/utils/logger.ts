/**
 * Lines look like: 2026-11-27T07:00:00.000Z [ERROR] [http] ...
 * Never log passwords, session cookies, or file bodies.
 */

type Level = "info" | "warn" | "error";

export type LogContext = Record<string, string | number | boolean | null | undefined>;

function formatContext(context?: LogContext) {
  if (!context) return "";
  const parts = Object.entries(context)
    .filter(([, value]) => value !== undefined && value !== "")
    .map(([key, value]) => `${key}=${value}`);
  return parts.length ? ` ${parts.join(" ")}` : "";
}

function write(level: Level, area: string, message: string, context?: LogContext, error?: unknown) {
  const line = `${new Date().toISOString()} [${level.toUpperCase()}] [${area}] ${message}${formatContext(context)}`;
  if (level === "error") {
    console.error(line);
    if (error instanceof Error && error.stack) console.error(error.stack);
    else if (error !== undefined) console.error(error);
    return;
  }
  if (level === "warn") {
    console.warn(line);
    if (error instanceof Error && error.message) console.warn(`  cause: ${error.message}`);
    return;
  }
  console.log(line);
}

export const logger = {
  info(area: string, message: string, context?: LogContext) {
    write("info", area, message, context);
  },
  warn(area: string, message: string, context?: LogContext, error?: unknown) {
    write("warn", area, message, context, error);
  },
  error(area: string, message: string, context?: LogContext, error?: unknown) {
    write("error", area, message, context, error);
  },
};

export function prismaErrorHint(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("code" in error)) return null;
  const code = String((error as { code: unknown }).code);
  const hints: Record<string, string> = {
    P1000: "MySQL rejected the database user or password in DATABASE_URL.",
    P1001: "Cannot reach MySQL. Check that MySQL is running and DATABASE_URL host/port are correct.",
    P1002: "MySQL timed out.",
    P1017: "MySQL closed the connection unexpectedly.",
    P2002: "Unique constraint failed (duplicate EID or similar).",
    P2003: "Foreign-key constraint failed.",
    P2025: "The record to update or delete was not found.",
  };
  if (hints[code]) return `${hints[code]} (Prisma ${code})`;
  if (code.startsWith("P")) return `Database error Prisma ${code}.`;
  return null;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
