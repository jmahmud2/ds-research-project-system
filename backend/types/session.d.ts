/** Express session payload. `viewRole` is set only while staff is previewing another role. */
import type { Role } from "@prisma/client";

export type SessionUser = {
  id: number;
  eid: string;
  role: Role;
  firstName: string;
  lastName: string;
  preview?: boolean;
  mustChangePassword?: boolean;
};

declare module "express-session" {
  interface SessionData {
    user?: SessionUser;
    viewRole?: Role;
  }
}
