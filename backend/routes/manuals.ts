/** Staff User Manual Management. PUT body is a raw PDF (not JSON). */
import express, { Router } from "express";
import * as manualController from "../controllers/manualController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const manualsRouter = Router();

manualsRouter.use(requireAuth, requireRole("staff"));
manualsRouter.get("/", asyncHandler(manualController.list));
manualsRouter.get("/:audience", asyncHandler(manualController.download));
manualsRouter.put(
  "/:audience",
  express.raw({ type: () => true, limit: "10mb" }),
  asyncHandler(manualController.replace),
);
