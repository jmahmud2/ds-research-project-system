/**
 * MySQL-backed express-session store.
 */
import session from "express-session";
import { prisma } from "../database/index.js";
import { logger } from "./logger.js";

type Done = (err?: unknown) => void;
type GetDone = (err: unknown, sess?: session.SessionData | null) => void;

function expiryOf(sess: session.SessionData) {
  if (sess.cookie?.expires) return new Date(sess.cookie.expires);
  return new Date(Date.now() + 8 * 60 * 60 * 1000);
}

export class PrismaSessionStore extends session.Store {
  get(sid: string, callback: GetDone) {
    void prisma.session
      .findUnique({ where: { id: sid } })
      .then(async (row) => {
        if (!row) {
          callback(null, null);
          return;
        }
        if (row.expiresAt.getTime() < Date.now()) {
          await prisma.session.deleteMany({ where: { id: sid } });
          callback(null, null);
          return;
        }
        callback(null, JSON.parse(row.data) as session.SessionData);
      })
      .catch((error) => {
        logger.error("session", "Could not read session from MySQL.", { sid }, error);
        callback(error);
      });
  }

  set(sid: string, sess: session.SessionData, callback?: Done) {
    const expiresAt = expiryOf(sess);
    const data = JSON.stringify(sess);
    void prisma.session
      .upsert({
        where: { id: sid },
        create: { id: sid, data, expiresAt },
        update: { data, expiresAt },
      })
      .then(() => callback?.())
      .catch((error) => {
        logger.error("session", "Could not write session to MySQL.", { sid }, error);
        callback?.(error);
      });
  }

  destroy(sid: string, callback?: Done) {
    void prisma.session
      .deleteMany({ where: { id: sid } })
      .then(() => callback?.())
      .catch((error) => {
        logger.error("session", "Could not delete session on logout.", { sid }, error);
        callback?.(error);
      });
  }
}
