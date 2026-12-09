/**
 * Defaults: student password = SID, staff/professor = EID.
 * Login is bcrypt only.
 */
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { Role } from "@prisma/client";

const ROUNDS = 10;

export function defaultPasswordFor(role: Role | string, eid: string, studentId?: string | null) {
  if (role === "student") {
    const sid = studentId?.trim();
    if (!sid) {
      throw new Error("Student ID is required. It is the student’s default password.");
    }
    return sid;
  }
  return eid.trim();
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

export function generatePassword(): string {
  return randomBytes(9).toString("base64url");
}
