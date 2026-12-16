/**
 * Login, logout, session, and staff “view as”. The banner says whether topic collection or applications are open.
 */
import type { Role } from "@prisma/client";
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database/index.js";
import { authService } from "../services/authService.js";
import { settingsService } from "../services/settingsService.js";
import { sessionActor, sessionUser } from "../utils/actor.js";
import { assertAuthLimit, clearAuthFailures, clientIp, recordAuthFailure } from "../utils/authLimit.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { SESSION_COOKIE_NAME, sessionCookiePath } from "../utils/publicPath.js";
import { formatAcademicYear } from "../utils/term.js";

function sessionFields(user: {
  id: number;
  eid: string;
  role: "staff" | "teacher" | "student";
  firstName: string;
  lastName: string;
  mustChangePassword?: boolean;
}) {
  return {
    id: user.id,
    eid: user.eid,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    mustChangePassword: Boolean(user.mustChangePassword),
  };
}

async function banner(role?: Role, userId?: number) {
  const windows = await settingsService.bannerWindows();
  if (role === "student" && userId) {
    const placed = await prisma.application.findFirst({
      where: { status: "accepted", group: { members: { some: { userId } } } },
      include: { topic: { select: { title: true } } },
    });
    if (placed) {
      return {
        message: `Your group is placed on "${placed.topic.title}". Course registration is handled outside this system.`,
        ready: true,
      };
    }
    if (!windows.applicationsOpen) {
      return {
        message: windows.yearReady
          ? `The application stage is closed for ${formatAcademicYear(windows.academicYear)} ${windows.termLabel}. You can still see your group.`
          : "Applications are closed. You can still see your group.",
        ready: false,
      };
    }
    return {
      message: "Applications are open. Form a group, wait until every member accepts, then apply to one faculty topic.",
      ready: true,
    };
  }
  if (role === "teacher") {
    const parts = [
      windows.topicsOpen ? "The topic-entry stage is open." : "The topic-entry stage is closed.",
      windows.applicationsOpen ? "Groups may apply today." : "The application stage is closed.",
      windows.selectOpen ? "You may accept or reject groups today." : "The accept/reject stage is closed.",
    ];
    return { message: parts.join(" "), ready: true };
  }
  if (!windows.yearReady) {
    return { message: "Set the academic year, term, and stage dates on Stage Management.", ready: true };
  }
  const open = [
    windows.topicsOpen ? "topic entry" : "",
    windows.applicationsOpen ? "applications" : "",
    windows.selectOpen ? "accept/reject" : "",
  ].filter(Boolean);
  return {
    message: open.length
      ? `${formatAcademicYear(windows.academicYear)} ${windows.termLabel}: ${open.join(", ")} open today.`
      : `${formatAcademicYear(windows.academicYear)} ${windows.termLabel}. No stage is open today.`,
    ready: true,
  };
}

function payload(req: Request) {
  const realUser = sessionUser(req);
  return {
    user: sessionActor(req),
    realUser,
    preview: Boolean(req.session.viewRole),
  };
}

function regenerateSession(req: Request) {
  return new Promise<void>((resolve, reject) => {
    if (!req.session?.regenerate) {
      reject(new AppError(500, "Session is not available on this request.", "NO_SESSION"));
      return;
    }
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}

const loginSchema = z.object({
  eid: z.string().min(1),
  password: z.string().min(1),
});

export async function login(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);
  const ip = clientIp(req);
  const eidKey = `eid:${input.eid.trim().toLowerCase()}`;
  const ipKey = `ip:${ip}`;
  assertAuthLimit(ipKey);
  assertAuthLimit(eidKey);
  try {
    const user = await authService.login(input.eid.trim(), input.password);
    clearAuthFailures(ipKey);
    clearAuthFailures(eidKey);
    await regenerateSession(req);
    req.session.user = sessionFields(user);
    req.session.viewRole = undefined;
    const body = payload(req);
    res.json({ ...body, banner: await banner(body.user.role, body.user.id) });
  } catch (error) {
    recordAuthFailure(ipKey);
    recordAuthFailure(eidKey);
    if (error instanceof AppError && error.code === "INVALID_CREDENTIALS") {
      logger.warn("auth", "Failed login (password not logged)", { eid: input.eid.trim(), ip });
    }
    throw error;
  }
}

export async function logout(req: Request, res: Response) {
  await new Promise<void>((resolve, reject) => {
    req.session.destroy((err) => (err ? reject(err) : resolve()));
  });
  res.clearCookie(SESSION_COOKIE_NAME, {
    path: sessionCookiePath(),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  res.status(204).send();
}

export async function me(req: Request, res: Response) {
  if (!req.session.user) {
    res.json({ user: null, realUser: null, preview: false, banner: await banner() });
    return;
  }
  const body = payload(req);
  const row = await prisma.user.findUnique({ where: { id: body.user.id } });
  res.json({
    ...body,
    user: {
      ...body.user,
      studentId: row?.studentId,
      email: row?.email,
      course: row?.course,
      programme: row?.programme,
      mustChangePassword: row?.mustChangePassword,
    },
    banner: await banner(body.user.role, body.user.id),
  });
}

export async function forgotPassword(req: Request, res: Response) {
  const input = z.object({ eid: z.string().min(1) }).parse(req.body);
  const ip = clientIp(req);
  assertAuthLimit(`forgot:${ip}`);
  res.json(await authService.forgotPassword(input.eid));
}

export async function changePassword(req: Request, res: Response) {
  const input = z.object({ newPassword: z.string(), confirmPassword: z.string() }).parse(req.body);
  await authService.changePassword(sessionUser(req).id, input.newPassword, input.confirmPassword);
  if (req.session.user) req.session.user.mustChangePassword = false;
  res.json({ ok: true });
}

export async function viewAs(req: Request, res: Response) {
  const real = sessionUser(req);
  if (real.role !== "staff") throw new AppError(403, "Forbidden", "FORBIDDEN");
  const input = z.object({ role: z.enum(["staff", "teacher", "student"]) }).parse(req.body);
  req.session.viewRole = input.role === "staff" ? undefined : input.role;
  const body = payload(req);
  res.json({ ...body, banner: await banner(body.user.role, body.user.id) });
}
