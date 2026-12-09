/**
 * Multipart parser for staff compose (extra attachments on POST /api/users/email).
 * JSON bodies pass through unchanged so existing clients still work.
 */
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { AppError } from "../utils/errors.js";
import { MAX_COMPOSE_FILE_BYTES, MAX_COMPOSE_FILES, assertAllowedComposeFile } from "../utils/mailCompose.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: MAX_COMPOSE_FILES, fileSize: MAX_COMPOSE_FILE_BYTES },
  fileFilter: (_req, file, cb) => {
    try {
      assertAllowedComposeFile(file.originalname);
      cb(null, true);
    } catch (error) {
      cb(error as Error);
    }
  },
});

const parseFiles = upload.array("files", MAX_COMPOSE_FILES);

export function mailFiles(req: Request, res: Response, next: NextFunction) {
  parseFiles(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof AppError) {
      next(error);
      return;
    }
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        next(new AppError(400, "Each attachment must be 5 MB or smaller.", "FILE_TOO_LARGE"));
        return;
      }
      if (error.code === "LIMIT_FILE_COUNT") {
        next(new AppError(400, `You can attach up to ${MAX_COMPOSE_FILES} files.`, "TOO_MANY_FILES"));
        return;
      }
      next(new AppError(400, "Could not read the attached files.", "UPLOAD_FAILED"));
      return;
    }
    next(error);
  });
}
