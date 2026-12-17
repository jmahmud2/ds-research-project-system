/**
 * Demo users for the laptop (not live campus accounts).
 * Staff/professor password = EID. Student password = SID.
 * Four MSDS students on DSC6002 (plus any students staff add by hand, such as jmahmud3).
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
  await prisma.studyProgramme.upsert({
    where: { name: "MSDS" },
    create: { name: "MSDS", courseCode: "DSC6002", groupMin: 5, groupMax: 5 },
    update: {},
  });
  await prisma.studyProgramme.upsert({
    where: { name: "MSAIFS" },
    create: { name: "MSAIFS", courseCode: "DSC6022", groupMin: 4, groupMax: 5 },
    update: {},
  });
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
    ["wklam2", "50000021", "Wai Keung", "LAM"],
    ["pstse8", "50000022", "Pui Shan", "TSE"],
    ["ckleung4", "50000023", "Chun Kit", "LEUNG"],
    ["kyma6", "50000024", "Ka Yan", "MA"],
  ] as const;
  for (const [eid, studentId, firstName, lastName] of msds) {
    await upsertUser({
      eid,
      studentId,
      email: `${eid}-c@my.cityu.edu.hk`,
      firstName,
      lastName,
      role: "student",
      programme: "MSDS",
      course: "DSC6002",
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

  console.log("Seeded demo users. Staff dsstaff / dsstaff. Professor jmahmud / jmahmud. Student wklam2 / 50000021.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
