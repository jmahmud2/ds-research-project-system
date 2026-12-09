/**
 * Staff-editable templates and the outbound log. Placeholders are filled at send time.
 */
import type { EmailLog } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { sendDirectMail, sendTemplatedMail } from "../utils/mail.js";
import { personDisplayName } from "../utils/names.js";

export const emailService = {
  async listTemplates() {
    return prisma.emailTemplate.findMany({ orderBy: { name: "asc" } });
  },

  async getTemplate(id: number) {
    const template = await prisma.emailTemplate.findUnique({ where: { id } });
    if (!template) throw new AppError(404, "Template not found", "NOT_FOUND");
    return template;
  },

  async createTemplate(data: { name: string; subject: string; body: string }) {
    const name = data.name.trim();
    if (!name) throw new AppError(400, "Template name is required", "INVALID_NAME");
    const existing = await prisma.emailTemplate.findUnique({ where: { name } });
    if (existing) throw new AppError(400, "A template with this name already exists", "DUPLICATE_NAME");
    return prisma.emailTemplate.create({ data: { name, subject: data.subject, body: data.body } });
  },

  async updateTemplate(id: number, data: { subject?: string; body?: string }) {
    await this.getTemplate(id);
    return prisma.emailTemplate.update({ where: { id }, data });
  },

  async deleteTemplate(id: number) {
    await this.getTemplate(id);
    await prisma.emailTemplate.delete({ where: { id } });
    return { deleted: id };
  },

  async listLogs(query: Record<string, unknown>) {
    const where = logWhere(query);
    const sortBy = allowedSort(query.sortBy);
    const order = query.order === "asc" ? "asc" : "desc";
    const page = Math.max(1, Number.parseInt(String(query.page ?? "1"), 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(String(query.pageSize ?? "100"), 10) || 100));
    const total = await prisma.emailLog.count({ where });
    const logs = await prisma.emailLog.findMany({
      where,
      orderBy: { [sortBy]: order },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { logs: await decorateLogs(logs), total, page, pageSize };
  },

  async listLogsForExport(query: Record<string, unknown>) {
    const sortBy = allowedSort(query.sortBy);
    const logs = await prisma.emailLog.findMany({
      where: logWhere(query),
      orderBy: { [sortBy]: query.order === "asc" ? "asc" : "desc" },
      take: 10_000,
    });
    return decorateLogs(logs);
  },

  logExportRows(logs: Awaited<ReturnType<typeof decorateLogs>>) {
    const headers = ["EID", "Student ID", "Role", "Email", "Subject", "Status", "Failure reason", "Date", "Template"];
    const rows = logs.map((log) => [
      log.studentEid ?? "",
      log.studentId ?? "",
      log.role ?? "",
      log.toEmail,
      log.subject,
      log.status,
      log.errorMessage ?? "",
      log.createdAt.toISOString(),
      log.template,
    ]);
    return { headers, rows };
  },

  async sendTestMail(actorId: number, to?: string) {
    const user = await prisma.user.findUnique({ where: { id: actorId } });
    if (!user) throw new AppError(404, "User not found", "NOT_FOUND");
    const dest = to?.trim() || user.email;
    const log = await sendDirectMail({
      to: dest,
      studentEid: user.eid,
      subject: "DS Research Project System — SMTP test",
      body: [
        `Dear ${personDisplayName(user.firstName, user.lastName)},`,
        "",
        "This is a test message from the DS Research Project System.",
        "If you received it, outbound mail is working.",
        "",
        "Regards,",
        "Department of Data Science",
        "City University of Hong Kong",
      ].join("\n"),
      template: "SmtpTest",
      attachManual: false,
    });
    if (log.status !== "success") {
      throw new AppError(
        502,
        log.errorMessage || "The mail relay rejected this message. The attempt is recorded in Email Log.",
        "MAIL_FAILED",
      );
    }
    return { ok: true, to: dest };
  },

  async resendLogs(ids: number[]) {
    const logs = await prisma.emailLog.findMany({ where: { id: { in: ids } } });
    let resent = 0;
    for (const log of logs) {
      const user = log.studentEid ? await prisma.user.findUnique({ where: { eid: log.studentEid } }) : null;
      await sendTemplatedMail({
        templateName: log.template,
        to: log.toEmail,
        studentEid: log.studentEid ?? undefined,
        params: user
          ? {
              firstname: user.firstName,
              lastname: user.lastName,
              EID: user.eid,
              email: user.email,
              studentId: user.studentId ?? "",
            }
          : {},
      });
      resent += 1;
    }
    return { resent };
  },

  async clearLogs() {
    const result = await prisma.emailLog.deleteMany();
    return { deleted: result.count };
  },
};

const LOG_SORT = new Set([
  "createdAt",
  "status",
  "template",
  "studentEid",
  "studentId",
  "role",
  "toEmail",
  "subject",
  "errorMessage",
]);

function allowedSort(value: unknown) {
  return typeof value === "string" && LOG_SORT.has(value) ? value : "createdAt";
}

function logWhere(query: Record<string, unknown>) {
  const template = typeof query.template === "string" && query.template !== "all" ? query.template : undefined;
  const search = typeof query.search === "string" ? query.search.trim() : "";
  return {
    ...(template ? { template } : {}),
    ...(search
      ? {
          OR: [
            { studentEid: { contains: search } },
            { studentId: { contains: search } },
            { toEmail: { contains: search } },
            { subject: { contains: search } },
            { template: { contains: search } },
          ],
        }
      : {}),
  };
}

async function decorateLogs(logs: EmailLog[]) {
  const needLookup = logs.filter((log) => log.studentEid && (!log.studentId || !log.role));
  const eids = [...new Set(needLookup.map((log) => log.studentEid).filter((eid): eid is string => Boolean(eid)))];
  const users = eids.length
    ? await prisma.user.findMany({ where: { eid: { in: eids } }, select: { eid: true, studentId: true, role: true } })
    : [];
  const userByEid = new Map(users.map((user) => [user.eid, user]));
  return logs.map((log) => {
    const user = log.studentEid ? userByEid.get(log.studentEid) : undefined;
    return {
      ...log,
      studentId: log.studentId ?? user?.studentId ?? null,
      role: log.role ?? user?.role ?? null,
      errorMessage: log.errorMessage ?? null,
    };
  });
}
