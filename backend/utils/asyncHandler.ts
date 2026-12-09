/** Turns async route handlers into Express-safe functions that pass errors to `next`. */
import type { NextFunction, Request, Response } from "express";

export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void fn(req, res, next).catch(next);
  };
}
