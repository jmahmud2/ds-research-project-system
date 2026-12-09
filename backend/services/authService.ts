/** Login is EID + bcrypt only. Change password is New + Re-type; no complexity rule. */
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { generatePassword, hashPassword, verifyPassword } from "../utils/password.js";
import { sendTemplatedMail } from "../utils/mail.js";
import { TemplateName } from "../utils/templateNames.js";

export const authService = {
  async login(eid: string, password: string) {
    const user = await prisma.user.findUnique({ where: { eid } });
    const dummy = "$2a$10$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012345";
    const ok = await verifyPassword(password, user?.passwordHash ?? dummy);
    if (!user || !ok) {
      throw new AppError(401, "Invalid EID or password", "INVALID_CREDENTIALS");
    }
    await prisma.user.update({ where: { id: user.id }, data: { lastAccess: new Date() } });
    return { ...user, lastAccess: new Date() };
  },

  async forgotPassword(eid: string) {
    const user = await prisma.user.findUnique({ where: { eid: eid.trim() } });
    if (!user) return { ok: true };
    if (!process.env.SMTP_HOST) {
      throw new AppError(503, "Email is not configured, so the password was not changed.", "MAIL_NOT_CONFIGURED");
    }
    const password = generatePassword();
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password), mustChangePassword: false },
    });
    await sendTemplatedMail({
      templateName: TemplateName.forgotPassword,
      to: user.email,
      studentEid: user.eid,
      params: {
        firstname: user.firstName,
        lastname: user.lastName,
        password,
      },
    });
    return { ok: true };
  },

  async changePassword(userId: number, newPassword: string, confirmPassword: string) {
    if (newPassword !== confirmPassword) {
      throw new AppError(400, "New password and re-type do not match.", "PASSWORD_MISMATCH");
    }
    if (!newPassword) {
      throw new AppError(400, "Enter a new password.", "PASSWORD_EMPTY");
    }
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
    });
  },
};
