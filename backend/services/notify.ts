/**
 * Fire-and-forget templated mail. Failures are logged; they do not fail the HTTP request.
 */
import { sendTemplatedMail } from "../utils/mail.js";
import { logger } from "../utils/logger.js";

type Person = {
  eid: string;
  email: string;
  firstName: string;
  lastName: string;
  studentId?: string | null;
};

export async function notifyUser(templateName: string, user: Person, extra: Record<string, string> = {}) {
  try {
    await sendTemplatedMail({
      templateName,
      to: user.email,
      studentEid: user.eid,
      params: {
        firstname: user.firstName,
        lastname: user.lastName,
        EID: user.eid,
        eid: user.eid,
        email: user.email,
        studentId: user.studentId ?? "",
        student_firstname: extra.student_firstname ?? user.firstName,
        student_lastname: extra.student_lastname ?? user.lastName,
        ...extra,
      },
    });
  } catch (error) {
    logger.warn("mail", "Notification was not sent", { template: templateName, eid: user.eid }, error);
  }
}
