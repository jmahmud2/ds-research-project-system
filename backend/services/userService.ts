/**
 * User Management: create, import, update, and delete staff, professors, and students.
 * Students store a programme name and a course code locked together on Programme Management.
 * Term is stamped at archive, not when the account is added.
 * Default password is SID for students and EID for staff/professors. No complexity rules.
 */
import type { Prisma, Role, Term } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { fillPlaceholders, sendDirectMail, sendTemplatedMail, systemLink } from "../utils/mail.js";
import type { MailComposeOptions } from "../utils/mailCompose.js";
import { normalizeLastName, personDisplayName, teacherDisplayName } from "../utils/names.js";
import { assertProgrammeCoursePair, fillProgrammeCourse } from "../utils/programmeCourse.js";
import { courseService } from "./courseService.js";
import { programmeService } from "./programmeService.js";
import { defaultPasswordFor, hashPassword } from "../utils/password.js";
import { parseSort } from "../utils/sort.js";
import { parseTerm, termLabel } from "../utils/term.js";
import { resolveTemplateName, TemplateName } from "../utils/templateNames.js";

const USER_SORT = [
  "eid",
  "studentId",
  "lastName",
  "firstName",
  "email",
  "role",
  "department",
  "programme",
  "course",
  "term",
  "createdAt",
  "lastAccess",
];

/** Professors are DS faculty. No participating-department catalog. */
function departmentForRole(role: Role) {
  return role === "teacher" ? "Data Science" : "";
}

function publicUser(user: {
  id: number;
  eid: string;
  studentId: string | null;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  department: string;
  programme: string | null;
  course: string | null;
  term?: Term | null;
  createdAt: Date;
  lastAccess: Date | null;
}) {
  return {
    id: user.id,
    eid: user.eid,
    studentId: user.studentId,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    name: personDisplayName(user.firstName, user.lastName),
    role: user.role,
    department: user.department,
    programme: user.programme,
    course: user.course,
    term: user.term ?? null,
    termLabel: termLabel(user.term),
    createdAt: user.createdAt.toISOString(),
    lastAccess: user.lastAccess ? user.lastAccess.toISOString() : null,
  };
}

function rolesFromSearch(search: string): Role[] {
  const q = search.trim().toLowerCase();
  if (q.length < 2) return [];
  return (["staff", "teacher", "student"] as Role[]).filter((role) => {
    const label = role === "teacher" ? "professor" : role;
    return role.startsWith(q) || q.startsWith(role) || label.startsWith(q) || q.startsWith(label);
  });
}

function userMailParams(user: {
  eid: string;
  firstName: string;
  lastName: string;
  email: string;
  studentId: string | null;
  programme: string | null;
  course: string | null;
}) {
  return {
    name: personDisplayName(user.firstName, user.lastName),
    firstname: user.firstName,
    lastname: user.lastName,
    EID: user.eid,
    eid: user.eid,
    email: user.email,
    studentId: user.studentId ?? "",
    student_id: user.studentId ?? "",
    programme: user.programme ?? "",
    course: user.course ?? "",
    system_link: systemLink(),
    link: systemLink(),
  };
}

async function resolveStudentAudience(programmeRaw?: string | null, courseRaw?: string | null) {
  const filled = await fillProgrammeCourse(programmeRaw ?? "", courseRaw ?? "");
  await assertProgrammeCoursePair(filled.programme, filled.course);
  const programme = await programmeService.resolve(filled.programme);
  const course = await courseService.resolve(filled.course);
  return { programme: programme.name, course: course.code };
}

export const userService = {
  async list() {
    const users = await prisma.user.findMany({ orderBy: [{ role: "asc" }, { lastName: "asc" }, { firstName: "asc" }] });
    return users.map(publicUser);
  },

  async listUsers(query: Record<string, unknown>) {
    const { sortBy, order } = parseSort(query, USER_SORT, "eid");
    const search = typeof query.search === "string" ? query.search.trim() : "";
    const page = Math.max(Number(query.page) || 1, 1);
    const pageSize = Math.min(Math.max(Number(query.pageSize) || 100, 1), 500);
    const matchedRoles = rolesFromSearch(search);
    const and: Prisma.UserWhereInput[] = [];
    if (search) {
      and.push({
        OR: [
          { eid: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
          { email: { contains: search } },
          { department: { contains: search } },
          { studentId: { contains: search } },
          ...(matchedRoles.length ? [{ role: { in: matchedRoles } }] : []),
        ],
      });
    }
    const contains = (key: string, field: string) => {
      const value = typeof query[key] === "string" ? String(query[key]).trim() : "";
      if (value) and.push({ [field]: { contains: value } });
    };
    contains("eid", "eid");
    contains("studentId", "studentId");
    contains("email", "email");
    const departmentFilter = typeof query.department === "string" ? query.department.trim() : "";
    if (departmentFilter) and.push({ department: departmentFilter });
    const name = typeof query.name === "string" ? query.name.trim() : "";
    if (name) {
      and.push({ OR: [{ firstName: { contains: name } }, { lastName: { contains: name } }] });
    }
    const roleFilter = parseRoleFilter(typeof query.role === "string" ? query.role : "");
    if (roleFilter) and.push({ role: roleFilter });
    const programmeFilter = typeof query.programme === "string" ? query.programme.trim() : "";
    if (programmeFilter) and.push({ programme: programmeFilter });
    const courseFilter = typeof query.course === "string" ? query.course.trim() : "";
    if (courseFilter) and.push({ course: courseFilter });
    const termFilter = parseTermFilter(typeof query.term === "string" ? query.term : "");
    if (termFilter) and.push({ term: termFilter });
    const where = and.length ? { AND: and } : {};
    const [users, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        orderBy: { [sortBy]: order },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.user.count({ where }),
    ]);
    return { items: users.map(publicUser), total, page, pageSize };
  },

  userExportRows(users: ReturnType<typeof publicUser>[]) {
    return {
      headers: ["EID", "Student ID", "Name", "Email", "Role", "Programme", "Course", "Term"],
      rows: users.map((u) => [
        u.eid,
        u.studentId,
        personDisplayName(u.firstName, u.lastName),
        u.email,
        u.role,
        u.programme,
        u.course,
        u.termLabel,
      ]),
    };
  },

  /** Creates a user and emails the default (or typed) password. Student programme/course must match Programme Management. */
  async create(input: {
    eid: string;
    studentId?: string | null;
    email: string;
    firstName: string;
    lastName: string;
    role: Role;
    department?: string | null;
    password?: string | null;
    programme?: string | null;
    course?: string | null;
    term?: string | null;
    sendMail?: boolean;
  }) {
    const eid = input.eid.trim();
    if (!eid) throw new AppError(400, "EID is required.", "EID_REQUIRED");
    const existing = await prisma.user.findUnique({ where: { eid } });
    if (existing) throw new AppError(400, "That EID is already in use.", "DUPLICATE_EID");
    if (input.role === "student" && !input.studentId?.trim()) {
      throw new AppError(400, "Student ID is required. It is the student’s default password.", "SID_REQUIRED");
    }
    const audience = input.role === "student" ? await resolveStudentAudience(input.programme, input.course) : null;
    const programme = audience?.programme ?? null;
    const course = audience?.course ?? null;
    const password = input.password?.trim() || defaultPasswordFor(input.role, eid, input.studentId);
    const user = await prisma.user.create({
      data: {
        eid,
        studentId: input.studentId?.trim() || null,
        email: input.email.trim(),
        firstName: input.firstName.trim(),
        lastName: normalizeLastName(input.lastName),
        role: input.role,
        department: departmentForRole(input.role),
        programme,
        course,
        term: null,
        passwordHash: await hashPassword(password),
      },
    });
    void sendAccountMail(user, password);
    return publicUser(user);
  },

  /** Bulk create. Duplicate EIDs are skipped with a row error rather than aborting the whole file. */
  async importCsv(rows: {
    eid: string;
    studentId?: string;
    email: string;
    firstName: string;
    lastName: string;
    role?: string;
    department?: string;
    password?: string;
    programme?: string;
    course?: string;
    term?: string;
  }[]) {
    const failed: { eid: string; reason: string }[] = [];
    const created: ReturnType<typeof publicUser>[] = [];
    for (const row of rows) {
      try {
        const role = parseRole(row.role);
        created.push(
          await this.create({
            eid: row.eid,
            studentId: row.studentId,
            email: row.email,
            firstName: row.firstName,
            lastName: row.lastName,
            role,
            department: row.department,
            password: row.password,
            programme: role === "student" ? row.programme : null,
            course: role === "student" ? row.course : null,
            term: role === "student" ? row.term : null,
            sendMail: false,
          }),
        );
      } catch (error) {
        failed.push({
          eid: row.eid,
          reason: error instanceof AppError ? error.message : "Could not import this row.",
        });
      }
    }
    return { created, failed };
  },

  async get(id: number) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new AppError(404, "User not found", "NOT_FOUND");
    return publicUser(user);
  },

  /** Empty password field leaves the hash unchanged. Students still need a programme and a course. */
  async update(
    id: number,
    input: {
      email?: string;
      firstName?: string;
      lastName?: string;
      studentId?: string | null;
      role?: Role;
      department?: string | null;
      password?: string | null;
      programme?: string | null;
      course?: string | null;
      term?: string | null;
    },
  ) {
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, "User not found", "NOT_FOUND");
    const nextRole = input.role ?? existing.role;
    if (existing.role === "staff" && nextRole !== "staff") {
      const staffCount = await prisma.user.count({ where: { role: "staff" } });
      if (staffCount < 2) {
        throw new AppError(400, "Keep at least one staff account.", "LAST_STAFF");
      }
    }
    if (existing.role !== nextRole) {
      await assertNotInLiveWork(id);
    }
    if (nextRole === "student") {
      const sid = input.studentId === undefined ? existing.studentId : input.studentId?.trim() || null;
      if (!sid) {
        throw new AppError(400, "Student ID is required. It is the student’s default password.", "SID_REQUIRED");
      }
    }
    const audience =
      nextRole === "student"
        ? await resolveStudentAudience(
            input.programme === undefined ? existing.programme : input.programme,
            input.course === undefined ? existing.course : input.course,
          )
        : null;
    const programme = audience?.programme ?? null;
    const course = audience?.course ?? null;
    const password = input.password?.trim();
    const user = await prisma.user.update({
      where: { id },
      data: {
        email: input.email?.trim(),
        firstName: input.firstName?.trim(),
        lastName: input.lastName ? normalizeLastName(input.lastName) : undefined,
        studentId: input.studentId === undefined ? undefined : input.studentId?.trim() || null,
        role: nextRole,
        department: departmentForRole(nextRole),
        programme,
        course,
        term: nextRole === "student" ? existing.term : null,
        ...(password
          ? { passwordHash: await hashPassword(password), mustChangePassword: false }
          : {}),
      },
    });
    return publicUser(user);
  },

  /** Deletes users except the signed-in account. Always keeps at least one staff row. */
  async remove(ids: number[], actorId?: number) {
    const uniqueIds = [...new Set(ids.filter((id) => id !== actorId))];
    if (actorId != null && ids.includes(actorId) && uniqueIds.length === 0) {
      throw new AppError(400, "You cannot delete your own account.", "SELF_DELETE");
    }
    if (uniqueIds.length === 0) return { deleted: 0 };
    const staffCount = await prisma.user.count({ where: { role: "staff" } });
    const deletingStaff = await prisma.user.count({ where: { id: { in: uniqueIds }, role: "staff" } });
    if (staffCount - deletingStaff < 1) {
      throw new AppError(400, "Keep at least one staff account.", "LAST_STAFF");
    }
    for (const id of uniqueIds) {
      await assertNotInLiveWork(id);
    }
    await prisma.user.deleteMany({ where: { id: { in: uniqueIds } } });
    return { deleted: uniqueIds.length };
  },

  /** Resets to the default password and sends the Send Password template. */
  async sendPasswordToUser(id: number, extras?: MailComposeOptions, waitForMail = true) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new AppError(404, "User not found", "NOT_FOUND");
    const password = defaultPasswordFor(user.role, user.eid, user.studentId);
    await prisma.user.update({
      where: { id },
      data: { passwordHash: await hashPassword(password), mustChangePassword: false },
    });
    const send = sendTemplatedMail({
      templateName: TemplateName.sendPassword,
      to: user.email,
      studentEid: user.eid,
      params: {
        firstname: user.firstName,
        lastname: user.lastName,
        password,
        EID: user.eid,
      },
      ...extras,
    });
    if (!waitForMail) {
      void send;
      return { ok: true };
    }
    const log = await send;
    if (log.status !== "success") {
      throw new AppError(502, log.errorMessage || "The mail relay rejected this message.", "MAIL_FAILED");
    }
    return { ok: true };
  },

  async sendPasswordsToUsers(ids: number[]) {
    for (const id of ids) {
      await this.sendPasswordToUser(id, undefined, false);
    }
    return { sent: ids.length };
  },

  /** Staff mail-merge. Choosing the Send Password template resets passwords instead of sending the typed body. */
  async compose(
    ids: number[],
    input: { subject: string; body: string; template?: string },
    extras?: MailComposeOptions,
  ) {
    const uniqueIds = [...new Set(ids)];
    if (resolveTemplateName(input.template ?? "") === TemplateName.sendPassword) {
      for (const id of uniqueIds) {
        await this.sendPasswordToUser(id, extras, false);
      }
      return { sent: uniqueIds.length };
    }
    const users = await prisma.user.findMany({ where: { id: { in: uniqueIds } } });
    if (users.length === 0) throw new AppError(400, "No users found", "NO_USERS");
    for (const user of users) {
      const params = userMailParams(user);
      void sendDirectMail({
        to: user.email,
        studentEid: user.eid,
        subject: fillPlaceholders(input.subject, params),
        body: fillPlaceholders(input.body, params),
        template: input.template || "Custom",
        ...extras,
      });
    }
    return { sent: users.length };
  },

  /** Professors on the system. Students apply to a topic, not directly to a person. */
  async supervisors() {
    const teachers = await prisma.user.findMany({
      where: { role: "teacher" },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
    return teachers.map((teacher) => ({
      id: teacher.id,
      eid: teacher.eid,
      name: teacherDisplayName(teacher.firstName, teacher.lastName),
      department: teacher.department,
    }));
  },
};

async function sendAccountMail(
  user: { eid: string; email: string; firstName: string; lastName: string },
  password: string,
) {
  try {
    const log = await sendTemplatedMail({
      templateName: TemplateName.sendPassword,
      to: user.email,
      studentEid: user.eid,
      params: {
        firstname: user.firstName,
        lastname: user.lastName,
        password,
        EID: user.eid,
      },
    });
    if (log.status !== "success") {
      logger.warn("mail", "Account email was not delivered", { eid: user.eid, smtp: log.errorMessage });
    }
  } catch (error) {
    logger.warn("mail", "Account email was not sent", { eid: user.eid }, error);
  }
}

function parseRole(value?: string): Role {
  const raw = (value ?? "").trim().toLowerCase();
  if (raw === "staff") return "staff";
  if (raw === "teacher" || raw === "professor") return "teacher";
  return "student";
}

function parseRoleFilter(value: string): Role | null {
  const raw = value.trim().toLowerCase();
  if (raw === "staff") return "staff";
  if (raw === "teacher" || raw === "professor") return "teacher";
  if (raw === "student") return "student";
  return null;
}

function parseTermFilter(value: string): Term | null {
  return parseTerm(value);
}

async function assertNotInLiveWork(userId: number) {
  const topic = await prisma.topic.findFirst({ where: { ownerId: userId } });
  if (topic) {
    throw new AppError(400, "This professor still has a topic. Remove it first.", "HAS_TOPIC");
  }
  const leading = await prisma.projectGroup.findFirst({ where: { leaderId: userId } });
  if (leading) {
    throw new AppError(400, "This student leads a project group. Remove that group first.", "LEADS_GROUP");
  }
  const member = await prisma.groupMember.findFirst({ where: { userId } });
  if (member) {
    throw new AppError(400, "This student is still in a project group. Remove that group first.", "IN_GROUP");
  }
}

