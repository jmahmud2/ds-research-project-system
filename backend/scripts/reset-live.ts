/**
 * Clear live allocation data for a fresh deployment-style start.
 * Keeps user accounts, catalogues, email templates, and manuals.
 */
import "dotenv/config";
import { prisma } from "../database/index.js";

async function main() {
  await prisma.application.deleteMany();
  await prisma.groupMember.deleteMany();
  await prisma.projectGroup.deleteMany();
  await prisma.topic.deleteMany();
  await prisma.archive.deleteMany();
  await prisma.teacherQuota.deleteMany();
  await prisma.stage.updateMany({ data: { startDate: null, endDate: null } });
  await prisma.setting.deleteMany({
    where: { key: { in: ["cycle.academicYear", "cycle.term", "mailed.applications", "mailed.selectResults", "window.topics", "window.applications"] } },
  });
  await prisma.session.deleteMany();
  console.log("Live research-project data cleared. User accounts kept.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
