/** Demonstration accounts, stages, topic, and group for user-manual screenshots. sendMail is off. */
import { prisma } from "../database/index.js";
import { hashPassword } from "../utils/password.js";

const people = [
  { eid: "sfcheung", firstName: "Siu Fan", lastName: "CHEUNG", email: "sfcheung@example.edu", role: "staff" as const, password: "sfcheung" },
  {
    eid: "ctman",
    firstName: "Tai Man",
    lastName: "CHAN",
    email: "ctman@example.edu",
    role: "teacher" as const,
    password: "ctman",
    department: "Data Science",
  },
  {
    eid: "wmling",
    firstName: "Mei Ling",
    lastName: "WONG",
    email: "wmling@example.edu",
    role: "student" as const,
    password: "50001111",
    studentId: "50001111",
    programme: "MSDS",
    course: "DSC6002",
  },
  {
    eid: "limei",
    firstName: "Mei",
    lastName: "LI",
    email: "limei@example.edu",
    role: "student" as const,
    password: "50002222",
    studentId: "50002222",
    programme: "MSDS",
    course: "DSC6002",
  },
];

async function upsertSetting(key: string, value: string) {
  await prisma.setting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

async function main() {
  await prisma.studyProgramme.upsert({
    where: { name: "MSDS" },
    create: { name: "MSDS", courseCode: "DSC6002", groupMin: 2, groupMax: 4 },
    update: { courseCode: "DSC6002", groupMin: 2, groupMax: 4 },
  });
  await prisma.studyProgramme.upsert({
    where: { name: "MSAIFS" },
    create: { name: "MSAIFS", courseCode: "DSC6022", groupMin: 4, groupMax: 5 },
    update: { courseCode: "DSC6022", groupMin: 4, groupMax: 5 },
  });
  for (const code of ["DSC6002", "DSC6022"]) {
    await prisma.studyCourse.upsert({ where: { code }, create: { code }, update: {} });
  }

  await upsertSetting("cycle.academicYear", "2026-27");
  await upsertSetting("cycle.term", "SEM_B");
  await upsertSetting("cycle.startedRound", "1");

  const start = new Date("2026-12-01T00:00:00");
  const end = new Date("2027-01-31T00:00:00");
  await prisma.stage.updateMany({
    where: { round: 1 },
    data: { startDate: start, endDate: end },
  });

  const ids: Record<string, number> = {};
  for (const person of people) {
    const passwordHash = await hashPassword(person.password);
    const row = await prisma.user.upsert({
      where: { eid: person.eid },
      update: {
        firstName: person.firstName,
        lastName: person.lastName,
        email: person.email,
        role: person.role,
        passwordHash,
        department: "department" in person ? person.department ?? "" : "",
        studentId: "studentId" in person ? person.studentId : null,
        programme: "programme" in person ? person.programme : null,
        course: "course" in person ? person.course : null,
      },
      create: {
        eid: person.eid,
        firstName: person.firstName,
        lastName: person.lastName,
        email: person.email,
        role: person.role,
        passwordHash,
        department: "department" in person ? person.department ?? "" : "",
        studentId: "studentId" in person ? person.studentId : null,
        programme: "programme" in person ? person.programme : null,
        course: "course" in person ? person.course : null,
      },
    });
    ids[person.eid] = row.id;
    console.log("ok", person.eid, person.role);
  }

  await prisma.teacherQuota.upsert({
    where: { academicYear_teacherId: { academicYear: "2026-27", teacherId: ids.ctman } },
    create: { academicYear: "2026-27", teacherId: ids.ctman, allocated: 2, status: "active" },
    update: { allocated: 2, status: "active" },
  });

  await prisma.application.deleteMany({
    where: { group: { leader: { eid: { in: ["wmling", "limei"] } } } },
  });
  await prisma.groupMember.deleteMany({
    where: { user: { eid: { in: ["wmling", "limei"] } } },
  });
  await prisma.projectGroup.deleteMany({
    where: { leader: { eid: { in: ["wmling", "limei"] } } },
  });
  await prisma.topic.deleteMany({
    where: { ownerId: ids.ctman, title: "Hospital admission forecasting" },
  });

  const topic = await prisma.topic.create({
    data: {
      ownerId: ids.ctman,
      title: "Hospital admission forecasting",
      description: "Build and compare short-horizon forecast models for hospital admissions using departmental data.",
      remarks: "Groups should be comfortable with Python.",
      programme: "MSDS",
      course: "DSC6002",
      groupQuota: 1,
      visibleToStudents: true,
    },
  });

  const group = await prisma.projectGroup.create({
    data: {
      name: "Forecast team",
      leaderId: ids.wmling,
      course: "DSC6002",
      programme: "MSDS",
      groupNumber: "DEMO-01",
    },
  });
  await prisma.groupMember.createMany({
    data: [
      { groupId: group.id, userId: ids.wmling, inviteStatus: "accepted", respondedAt: new Date() },
      { groupId: group.id, userId: ids.limei, inviteStatus: "accepted", respondedAt: new Date() },
    ],
  });
  await prisma.application.create({
    data: {
      groupId: group.id,
      topicId: topic.id,
      round: 1,
      status: "pending",
    },
  });
  console.log("topic, group, application ready");
}

main().finally(() => prisma.$disconnect());
