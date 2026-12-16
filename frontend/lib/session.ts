"use client";

/** Session payload from GET /api/auth/me and POST /api/auth/view. */
import { createContext, useContext } from "react";

export type Role = "staff" | "teacher" | "student";

export type SessionPerson = {
  id: number;
  eid: string;
  role: Role;
  firstName: string;
  lastName: string;
  studentId?: string | null;
  email?: string | null;
  course?: string | null;
  programme?: string | null;
  mustChangePassword?: boolean;
};

export type Banner = {
  message: string;
  ready: boolean;
};

export type Me = {
  user: SessionPerson;
  realUser: SessionPerson;
  preview?: boolean;
  banner: Banner;
};

export const SessionContext = createContext<Me | null>(null);

export function useSession() {
  return useContext(SessionContext);
}
