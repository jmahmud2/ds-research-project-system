/**
 * API process entry. Loads `.env`, then starts the Express app on PORT (default 3021).
 * On listen, seeds email templates and user-manual PDFs, and polls once a minute
 * so students are emailed application results after the accept/reject deadline.
 */
import "dotenv/config";
import { createApp } from "./app.js";
import { registerManualsFromDisk } from "./services/manualService.js";
import { maybeMailSelectResults } from "./services/resultNotify.js";
import { seedEmailTemplates } from "./services/seedTemplates.js";
import { settingsService } from "./services/settingsService.js";
import { errorMessage, logger } from "./utils/logger.js";
import { verifySmtp } from "./utils/mail.js";

const port = Number(process.env.PORT ?? 3021);
const listenHost = process.env.LISTEN_HOST?.trim() || "0.0.0.0";
const app = createApp();

process.on("unhandledRejection", (reason) => {
  logger.error("process", "Unhandled promise rejection.", { cause: errorMessage(reason) }, reason);
});

process.on("uncaughtException", (error) => {
  logger.error("process", "Uncaught exception. The API will exit.", { cause: error.message }, error);
  process.exit(1);
});

app.listen(port, listenHost, () => {
  logger.info("api", "DS Research Project API listening", {
    url: `http://${listenHost === "0.0.0.0" ? "localhost" : listenHost}:${port}`,
    env: process.env.NODE_ENV || "development",
  });
  void seedEmailTemplates().catch((error) => {
    logger.error("mail", "Could not seed email templates", {}, error);
  });
  void registerManualsFromDisk().catch((error) => {
    logger.error("manuals", "Could not register user-manual PDFs from disk.", {}, error);
  });
  void verifySmtp();
  void settingsService.ensureReady().catch((error) => {
    logger.error("settings", "Could not ensure stages", {}, error);
  });
  void maybeMailSelectResults();
  void settingsService.maybeMailApplicationsOpen();
  setInterval(() => {
    void maybeMailSelectResults();
    void settingsService.maybeMailApplicationsOpen();
  }, 60_000);
});
