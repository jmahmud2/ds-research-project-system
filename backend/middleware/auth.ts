/**
 * Session gates. Staff "view as" sets viewRole: GET is allowed, writes are blocked.
 */
import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/errors.js";

function requestPath(req: Request) {
  return req.originalUrl.split("?")[0];
}

function isPreviewSafe(req: Request) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return true;
  const path = requestPath(req);
  return path.endsWith("/auth/view") || path.endsWith("/auth/logout") || path.endsWith("/auth/change-password");
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.session?.user) {
    next(new AppError(401, "Not authenticated", "UNAUTHENTICATED"));
    return;
  }
  if (req.session.viewRole && !isPreviewSafe(req)) {
    next(
      new AppError(
        400,
        "This is a preview of the professor or student screens. Switch back to Staff view to make changes.",
        "PREVIEW_ONLY",
      ),
    );
    return;
  }
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.session?.user;
    if (!user) {
      next(new AppError(401, "Not authenticated", "UNAUTHENTICATED"));
      return;
    }
    const role = req.session.viewRole ?? user.role;
    if (roles.includes(role)) {
      next();
      return;
    }
    next(new AppError(403, "Forbidden", "FORBIDDEN"));
  };
}
