/**
 * HTTP routes. Session cookie `ds_research.sid`. Roles: staff, teacher (shown as Professor), student.
 * Staff “view as” may GET student/professor routes; writes stay blocked except view, logout, and password.
 */
import { Router } from "express";
import multer from "multer";
import * as authController from "../controllers/authController.js";
import * as emailController from "../controllers/emailController.js";
import * as archiveController from "../controllers/archiveController.js";
import * as applicationController from "../controllers/applicationController.js";
import * as groupController from "../controllers/groupController.js";
import * as topicController from "../controllers/topicController.js";
import * as quotaController from "../controllers/quotaController.js";
import * as windowController from "../controllers/windowController.js";
import * as userController from "../controllers/userController.js";
import * as courseController from "../controllers/courseController.js";
import * as programmeController from "../controllers/programmeController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { mailFiles } from "../middleware/mailFiles.js";
import { manualsRouter } from "./manuals.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
});

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// Auth: EID login, session, forgot/change password, staff view-as.
apiRouter.post("/auth/login", asyncHandler(authController.login));
apiRouter.post("/auth/logout", asyncHandler(authController.logout));
apiRouter.get("/auth/me", asyncHandler(authController.me));
apiRouter.post("/auth/forgot-password", asyncHandler(authController.forgotPassword));
apiRouter.post("/auth/change-password", requireAuth, asyncHandler(authController.changePassword));
apiRouter.post("/auth/view", requireAuth, asyncHandler(authController.viewAs));

// Topics, groups, and applications.
apiRouter.get("/topics", requireAuth, requireRole("staff", "teacher", "student"), asyncHandler(topicController.list));
apiRouter.get("/topics/window", requireAuth, requireRole("teacher"), asyncHandler(topicController.addWindow));
apiRouter.get("/topics/export", requireAuth, requireRole("staff", "teacher"), asyncHandler(topicController.exportTopics));
apiRouter.post("/topics/visibility", requireAuth, requireRole("staff"), asyncHandler(topicController.setVisibility));
apiRouter.post("/topics/delete", requireAuth, requireRole("staff", "teacher"), asyncHandler(topicController.removeMany));
apiRouter.post("/topics/import", requireAuth, requireRole("staff"), upload.single("file"), asyncHandler(topicController.importTopics));
apiRouter.get("/topics/:id", requireAuth, requireRole("staff", "teacher", "student"), asyncHandler(topicController.get));
apiRouter.post("/topics", requireAuth, requireRole("staff", "teacher"), asyncHandler(topicController.create));
apiRouter.patch("/topics/:id", requireAuth, requireRole("staff", "teacher"), asyncHandler(topicController.update));
apiRouter.delete("/topics/:id", requireAuth, requireRole("staff", "teacher"), asyncHandler(topicController.remove));

apiRouter.get("/groups/mine", requireAuth, requireRole("student"), asyncHandler(groupController.mine));
apiRouter.get("/groups/unplaced", requireAuth, requireRole("staff"), asyncHandler(groupController.unplaced));
apiRouter.patch("/groups/:id/number", requireAuth, requireRole("staff"), asyncHandler(groupController.setNumber));
apiRouter.get("/groups/invites", requireAuth, requireRole("student"), asyncHandler(groupController.invites));
apiRouter.post("/groups/invites/:id/accept", requireAuth, requireRole("student"), asyncHandler(groupController.acceptInvite));
apiRouter.post("/groups/invites/:id/decline", requireAuth, requireRole("student"), asyncHandler(groupController.declineInvite));
apiRouter.post("/groups", requireAuth, requireRole("student"), asyncHandler(groupController.create));
apiRouter.delete("/groups/:id", requireAuth, requireRole("student"), asyncHandler(groupController.remove));

apiRouter.get("/applications/mine", requireAuth, requireRole("student"), asyncHandler(applicationController.mine));
apiRouter.post("/applications", requireAuth, requireRole("student"), asyncHandler(applicationController.apply));
apiRouter.post("/applications/:id/withdraw", requireAuth, requireRole("student"), asyncHandler(applicationController.withdraw));
apiRouter.get("/applications/inbox", requireAuth, requireRole("teacher"), asyncHandler(applicationController.inbox));
apiRouter.get("/applications/accepted", requireAuth, requireRole("teacher"), asyncHandler(applicationController.accepted));
apiRouter.get("/applications/rejected", requireAuth, requireRole("teacher"), asyncHandler(applicationController.rejected));
apiRouter.post("/applications/:id/accept", requireAuth, requireRole("teacher"), asyncHandler(applicationController.accept));
apiRouter.post("/applications/:id/reject", requireAuth, requireRole("teacher"), asyncHandler(applicationController.reject));
apiRouter.post("/applications/:id/reaccept", requireAuth, requireRole("teacher"), asyncHandler(applicationController.reaccept));
apiRouter.get(
  "/applications/accepted/export",
  requireAuth,
  requireRole("teacher"),
  asyncHandler(applicationController.exportAccepted),
);
apiRouter.get("/applications/staff", requireAuth, requireRole("staff"), asyncHandler(applicationController.staffList));
apiRouter.get("/applications/staff/export", requireAuth, requireRole("staff"), asyncHandler(applicationController.exportStaff));
apiRouter.get("/applications/accepted-all", requireAuth, requireRole("staff"), asyncHandler(applicationController.acceptedAll));
apiRouter.get(
  "/applications/accepted-all/export",
  requireAuth,
  requireRole("staff"),
  asyncHandler(applicationController.exportAcceptedAll),
);
apiRouter.get("/applications/unassigned", requireAuth, requireRole("staff"), asyncHandler(applicationController.unassigned));
apiRouter.post("/applications/notify-results", requireAuth, requireRole("staff"), asyncHandler(applicationController.notifyResults));
apiRouter.post("/applications/notify-unassigned", requireAuth, requireRole("staff"), asyncHandler(applicationController.notifyUnassigned));
apiRouter.post("/applications/delete", requireAuth, requireRole("staff"), asyncHandler(applicationController.removeMany));
apiRouter.post("/applications/staff", requireAuth, requireRole("staff"), asyncHandler(applicationController.staffPlace));
apiRouter.get(
  "/applications/:id",
  requireAuth,
  requireRole("staff", "teacher", "student"),
  asyncHandler(applicationController.getOne),
);

// User Management and staff catalogs (programmes, courses).
apiRouter.get("/users", requireAuth, requireRole("staff"), asyncHandler(userController.list));
apiRouter.post("/users", requireAuth, requireRole("staff"), asyncHandler(userController.create));
apiRouter.post("/users/delete", requireAuth, requireRole("staff"), asyncHandler(userController.removeMany));
apiRouter.post("/users/send-passwords", requireAuth, requireRole("staff"), asyncHandler(userController.sendPasswords));
apiRouter.post("/users/email", requireAuth, requireRole("staff"), mailFiles, asyncHandler(userController.compose));
apiRouter.post(
  "/users/import",
  requireAuth,
  requireRole("staff"),
  upload.single("file"),
  asyncHandler(userController.importCsv),
);
apiRouter.get("/users/export", requireAuth, requireRole("staff"), asyncHandler(userController.exportUsers));
apiRouter.get("/users/:id", requireAuth, requireRole("staff"), asyncHandler(userController.get));
apiRouter.patch("/users/:id", requireAuth, requireRole("staff"), asyncHandler(userController.update));
apiRouter.delete("/users/:id", requireAuth, requireRole("staff"), asyncHandler(userController.removeOne));
apiRouter.post("/users/:id/send-password", requireAuth, requireRole("staff"), asyncHandler(userController.sendPassword));

apiRouter.get("/programmes", requireAuth, requireRole("staff", "teacher", "student"), asyncHandler(programmeController.list));
apiRouter.post("/programmes", requireAuth, requireRole("staff"), asyncHandler(programmeController.create));
apiRouter.patch("/programmes/:id", requireAuth, requireRole("staff"), asyncHandler(programmeController.update));
apiRouter.delete("/programmes/:id", requireAuth, requireRole("staff"), asyncHandler(programmeController.remove));
apiRouter.get("/courses", requireAuth, requireRole("staff", "teacher"), asyncHandler(courseController.list));
apiRouter.post("/courses", requireAuth, requireRole("staff"), asyncHandler(courseController.create));
apiRouter.delete("/courses/:id", requireAuth, requireRole("staff"), asyncHandler(courseController.remove));

apiRouter.use("/manuals", manualsRouter);

// Email templates, outbound log, and SMTP test.
apiRouter.get("/email/templates", requireAuth, requireRole("staff"), asyncHandler(emailController.listTemplates));
apiRouter.post("/email/templates", requireAuth, requireRole("staff"), asyncHandler(emailController.createTemplate));
apiRouter.get("/email/templates/:id", requireAuth, requireRole("staff"), asyncHandler(emailController.getTemplate));
apiRouter.patch("/email/templates/:id", requireAuth, requireRole("staff"), asyncHandler(emailController.updateTemplate));
apiRouter.delete("/email/templates/:id", requireAuth, requireRole("staff"), asyncHandler(emailController.removeTemplate));
apiRouter.get("/email/logs/export", requireAuth, requireRole("staff"), asyncHandler(emailController.exportLogs));
apiRouter.get("/email/logs", requireAuth, requireRole("staff"), asyncHandler(emailController.listLogs));
apiRouter.post("/email/logs/resend", requireAuth, requireRole("staff"), asyncHandler(emailController.resend));
apiRouter.delete("/email/logs", requireAuth, requireRole("staff"), asyncHandler(emailController.clear));
apiRouter.post("/email/test", requireAuth, requireRole("staff"), asyncHandler(emailController.sendTest));

// Stage Management, accepted groups, and archives.
apiRouter.get("/quotas", requireAuth, requireRole("staff", "teacher"), asyncHandler(quotaController.listQuotas));
apiRouter.get("/quotas/me", requireAuth, requireRole("staff", "teacher"), asyncHandler(quotaController.myQuota));
apiRouter.put("/quotas", requireAuth, requireRole("staff"), asyncHandler(quotaController.saveQuotas));

apiRouter.get("/settings/windows", requireAuth, requireRole("staff"), asyncHandler(windowController.get));
apiRouter.put("/settings/term", requireAuth, requireRole("staff"), asyncHandler(windowController.setTerm));
apiRouter.post("/stages/enable-round", requireAuth, requireRole("staff"), asyncHandler(windowController.enableRound));
apiRouter.post("/stages/start-round", requireAuth, requireRole("staff"), asyncHandler(windowController.startRound));
apiRouter.post("/stages/enable-another-round", requireAuth, requireRole("staff"), asyncHandler(windowController.enableAnotherRound));
apiRouter.post("/stages/start-another-round", requireAuth, requireRole("staff"), asyncHandler(windowController.startAnotherRound));
apiRouter.post("/stages/end-session", requireAuth, requireRole("staff"), asyncHandler(windowController.endSession));
apiRouter.get("/stages/:id", requireAuth, requireRole("staff"), asyncHandler(windowController.getStage));
apiRouter.patch("/stages/:id", requireAuth, requireRole("staff"), asyncHandler(windowController.updateStage));
apiRouter.get("/archives", requireAuth, requireRole("staff"), asyncHandler(archiveController.list));
apiRouter.post("/archives", requireAuth, requireRole("staff"), asyncHandler(archiveController.create));
apiRouter.post("/archives/:id/undo", requireAuth, requireRole("staff"), asyncHandler(archiveController.undo));
apiRouter.post("/archives/import", requireAuth, requireRole("staff"), upload.single("file"), asyncHandler(archiveController.importHistorical));
apiRouter.get("/archives/:id/export", requireAuth, requireRole("staff"), asyncHandler(archiveController.exportRecords));
apiRouter.get("/archives/:id/records", requireAuth, requireRole("staff"), asyncHandler(archiveController.records));
apiRouter.get("/archives/:id", requireAuth, requireRole("staff"), asyncHandler(archiveController.get));
apiRouter.delete("/archives/:id", requireAuth, requireRole("staff"), asyncHandler(archiveController.remove));
