/**
 * Session helpers. `sessionActor` is the real user unless staff is in “view as”, then it uses viewRole.
 */
import type { Request } from "express";
import type { SessionUser } from "../types/session.js";
import { AppError } from "./errors.js";

export function sessionUser(req: Request): SessionUser {
  if (!req.session.user) throw new AppError(401, "Not authenticated", "UNAUTHENTICATED");
  return req.session.user;
}

export function sessionActor(req: Request): SessionUser {
  const user = sessionUser(req);
  if (!req.session.viewRole) return user;
  return { ...user, role: req.session.viewRole, preview: true };
}
