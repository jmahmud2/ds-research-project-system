/**
 * Demo users for the laptop (not live campus accounts).
 * Staff/professor password = EID. Student password = SID.
 * Five MSDS students on DSC6002 and four MSAIFS students on DSC6022.
 */
import "dotenv/config";
import { prisma } from "../database/index.js";
import { defaultPasswordFor, hashPassword } from "../utils/password.js";

async function upsertUser(row: {
  eid: string;
  studentId?: string | null;
  email: string;
  firstName: string;
  lastName: string;
  role: "staff" | "teacher" | "student";
  programme?: string | null;
  course?: string | null;
}) {
  const passwordHash = await hashPassword(defaultPasswordFor(row.role, row.eid, row.studentId));
  await prisma.user.upsert({
    where: { eid: row.eid },
    create: {
      eid: row.eid,
      studentId: row.studentId ?? null,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName.toUpperCase(),
      role: row.role,
      department: row.role === "teacher" ? "Data Science" : "",
      programme: row.programme ?? null,
      course: row.course ?? null,
      passwordHash,
    },
    update: {
      studentId: row.studentId ?? null,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName.toUpperCase(),
      role: row.role,
      department: row.role === "teacher" ? "Data Science" : "",
      programme: row.programme ?? null,
      course: row.course ?? null,
      passwordHash,
    },
  });
}

async function main() {
  for (const name of ["MSDS", "MSAIFS"]) {
    await prisma.studyProgramme.upsert({ where: { name }, create: { name }, update: {} });
  }
  for (const code of ["DSC6002", "DSC6022"]) {
    await prisma.studyCourse.upsert({ where: { code }, create: { code }, update: {} });
  }
  await prisma.participatingDepartment.upsert({
    where: { name: "Data Science" },
    create: { name: "Data Science" },
    update: {},
  });

  await upsertUser({
    eid: "dsstaff",
    email: "dsstaff@example.edu",
    firstName: "Mei",
    lastName: "LI",
    role: "staff",
  });
  await upsertUser({
    eid: "jmahmud",
    email: "jmahmud@example.edu",
    firstName: "Jawad",
    lastName: "MAHMUD",
    role: "teacher",
  });
  await upsertUser({
    eid: "plam",
    email: "plam@example.edu",
    firstName: "Ping",
    lastName: "LAM",
    role: "teacher",
  });

  const msds = [
    ["mlwong8", "50000001", "Mei Ling", "WONG"],
    ["tmchan7", "50000002", "Tai Man", "CHAN"],
    ["sycheung3", "50000003", "Siu Yan", "CHEUNG"],
    ["kaho9", "50000004", "Ka Ho", "HO"],
    ["wlau6", "50000005", "Wing", "LAU"],
  ] as const;
  for (const [eid, studentId, firstName, lastName] of msds) {
    await upsertUser({
      eid,
      studentId,
      email: `${eid}@example.edu`,
      firstName,
      lastName,
      role: "student",
      programme: "MSDS",
      course: "DSC6002",
    });
  }

  const msaifs = [
    ["mli29", "50000006", "Mei", "LI"],
    ["cyip4", "50000007", "Chi", "YIP"],
    ["pkwok2", "50000008", "Pak", "KWOK"],
    ["hng5", "50000009", "Hoi", "NG"],
  ] as const;
  for (const [eid, studentId, firstName, lastName] of msaifs) {
    await upsertUser({
      eid,
      studentId,
      email: `${eid}@example.edu`,
      firstName,
      lastName,
      role: "student",
      programme: "MSAIFS",
      course: "DSC6022",
    });
  }

  const owner = await prisma.user.findUnique({ where: { eid: "jmahmud" } });
  if (owner) {
    const samples = [
      {
        title: "Short-term air quality forecasting",
        description: "Forecast hourly air quality from public station readings for a single semester project.",
        remarks: "Groups should be comfortable with Python.",
        groupQuota: 1,
        visibleToStudents: true,
      },
      {
        title: "Topic models for course feedback",
        description: "Compare simple topic models on anonymised course comments.",
        remarks: "Hidden until the professor marks it visible.",
        groupQuota: 1,
        visibleToStudents: false,
      },
    ];
    for (const sample of samples) {
      const existing = await prisma.topic.findFirst({ where: { ownerId: owner.id, title: sample.title } });
      if (!existing) {
        await prisma.topic.create({ data: { ownerId: owner.id, ...sample } });
      }
    }
  }

  for (const key of ["window.topics", "window.applications"]) {
    await prisma.setting.upsert({
      where: { key },
      create: { key, value: "false" },
      update: {},
    });
  }

  console.log("Seeded demo users. Staff dsstaff / dsstaff. Professor jmahmud / jmahmud. Student mlwong8 / 50000001.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
