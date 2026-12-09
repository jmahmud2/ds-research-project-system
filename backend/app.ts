/**
 * Express app for the DS Research Project API.
 * Sessions are cookie-based (8 hours, stored in MySQL, cookie name `ds_research.sid`).
 */
import cors from "cors";
import express from "express";
import session from "express-session";
import helmet from "helmet";
import { ZodError } from "zod";
import { apiRouter } from "./routes/index.js";
import { AppError } from "./utils/errors.js";
import { errorMessage, logger, prismaErrorHint } from "./utils/logger.js";
import { PrismaSessionStore } from "./utils/prismaSessionStore.js";
import { SESSION_COOKIE_NAME, sessionCookiePath } from "./utils/publicPath.js";

function sessionSecret() {
  const secret = (process.env.SESSION_SECRET ?? "").trim();
  const isProd = process.env.NODE_ENV === "production";
  if (isProd && (!secret || secret === "dev-only-change-me")) {
    throw new Error("SESSION_SECRET must be set to a strong value in production");
  }
  return secret || "dev-only-change-me";
}

function requestLogContext(req: express.Request) {
  const user = req.session?.user;
  return {
    method: req.method,
    path: (req.originalUrl ?? req.url).split("?")[0],
    eid: user?.eid,
    role: req.session?.viewRole ?? user?.role,
    preview: req.session?.viewRole ? true : undefined,
    ip: req.ip,
  };
}

export function createApp() {
  const app = express();
  const isProd = process.env.NODE_ENV === "production";

  app.set("trust proxy", process.env.TRUST_PROXY === "1" ? 1 : "loopback");

  const extraOrigins = (process.env.FRONTEND_ORIGIN ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: "cross-origin" },
      frameguard: { action: "deny" },
      hsts: false,
      referrerPolicy: { policy: "no-referrer" },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const allowed =
          extraOrigins.includes(origin) ||
          /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin) ||
          /^https?:\/\/144\.214\.\d{1,3}\.\d{1,3}(?::\d+)?$/.test(origin);
        callback(null, allowed ? origin : false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(
    session({
      name: SESSION_COOKIE_NAME,
      secret: sessionSecret(),
      resave: false,
      saveUninitialized: false,
      store: new PrismaSessionStore(),
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: "auto",
        maxAge: 8 * 60 * 60 * 1000,
        path: sessionCookiePath(),
      },
    }),
  );

  app.use("/api", apiRouter);

  app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const ctx = requestLogContext(req);

    if (err instanceof ZodError) {
      logger.warn("http", "Request body failed validation", { ...ctx });
      res.status(400).json(isProd ? { error: "Validation failed" } : { error: "Validation failed", details: err.issues });
      return;
    }

    if (err instanceof AppError) {
      const hint = prismaErrorHint(err);
      if (err.statusCode >= 500) {
        logger.error("http", err.message, { ...ctx, code: err.code, status: err.statusCode, hint }, err);
      } else {
        logger.warn("http", err.message, { ...ctx, code: err.code, status: err.statusCode });
      }
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }

    const hint = prismaErrorHint(err);
    logger.error(
      "http",
      hint || "Unhandled system error.",
      { ...ctx, status: 500, hint, cause: errorMessage(err) },
      err,
    );
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
