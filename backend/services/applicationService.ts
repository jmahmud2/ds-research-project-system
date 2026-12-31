/**
 * Group applications to faculty topics.
 * Only the leader applies. One live (pending or accepted) topic per allocation round.
 * A rejected group may apply to a different topic in the same round; the rejected topic stays hidden.
 * Accept withdraws other waiting applications for those members and counts against the topic quota.
 * Students are emailed results after the accept/reject stage end date, not when a professor clicks Accept or Reject.
 * A staff placement is accepted immediately and does not email the professor.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { personDisplayName, teacherDisplayName } from "../utils/names.js";
import { TemplateName } from "../utils/templateNames.js";
import { membersText, shapeGroup } from "./groupService.js";
import { notifyUser } from "./notify.js";
import { wasRejectedFromTopic } from "../utils/quota.js";
import { sameTopicAudience, wrongProgrammeMessage } from "../utils/topicAudience.js";
import { quotaService } from "./quotaService.js";
import { settingsService } from "./settingsService.js";
import { termLabel } from "../utils/term.js";

const userPublic = {
  select: {
    id: true,
    eid: true,
    firstName: true,
    lastName: true,
    studentId: true,
    email: true,
    course: true,
    programme: true,
    department: true,
    term: true,
  },
} as const;

const include = {
  group: {
    include: {
      leader: userPublic,
      members: { include: { user: userPublic }, orderBy: { id: "asc" as const } },
    },
  },
  topic: { include: { owner: userPublic } },
} satisfies Prisma.ApplicationInclude;

type AppRow = Prisma.ApplicationGetPayload<{ include: typeof include }>;

export function shapeApplication(row: AppRow) {
  return {
    id: row.id,
    status: row.status,
    placedByStaff: row.placedByStaff,
    createdAt: row.createdAt.toISOString(),
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
    group: shapeGroup(row.group),
    topic: {
      id: row.topic.id,
      title: row.topic.title,
      description: row.topic.description,
      remarks: row.topic.remarks,
      groupQuota: row.topic.groupQuota,
      programme: row.topic.programme,
      course: row.topic.course,
      owner: {
        id: row.topic.owner.id,
        eid: row.topic.owner.eid,
        name: teacherDisplayName(row.topic.owner.firstName, row.topic.owner.lastName),
        department: row.topic.owner.department,
      },
    },
  };
}

function mailExtras(row: AppRow, extra: Record<string, string> = {}) {
  return {
    group_name: row.group.name,
    group_number: row.group.groupNumber ?? "",
    leader_name: personDisplayName(row.group.leader.firstName, row.group.leader.lastName),
    topic_title: row.topic.title,
    course: row.group.course,
    members: membersText(row.group.members),
    EID: row.group.leader.eid,
    supervisor_firstname: row.topic.owner.firstName,
    supervisor_lastname: row.topic.owner.lastName,
    supervisor_name: teacherDisplayName(row.topic.owner.firstName, row.topic.owner.lastName),
    ...extra,
  };
}

type Tx = Prisma.TransactionClient;

/** Other waiting applications whose groups include any of these students. */
async function withdrawOtherPending(tx: Tx, memberIds: number[], keepId: number, now: Date) {
  const others = await tx.application.findMany({
    where: {
      id: { not: keepId },
      status: "pending",
      group: { members: { some: { userId: { in: memberIds } } } },
    },
    include,
  });
  if (others.length > 0) {
    await tx.application.updateMany({
      where: { id: { in: others.map((row) => row.id) } },
      data: { status: "withdrawn", decidedAt: now },
    });
  }
  return others;
}

async function notifyMembers(template: string, row: AppRow, extra: Record<string, string> = {}) {
  for (const member of row.group.members) {
    await notifyUser(template, member.user, mailExtras(row, extra));
  }
}

async function notifyWithdrawnOwners(withdrawn: AppRow[], acceptedTitle: string) {
  for (const row of withdrawn) {
    await notifyUser(TemplateName.applicationWithdrawn, row.topic.owner, mailExtras(row, { accepted_topic_title: acceptedTitle }));
  }
}

export const applicationService = {
  /** One application for the members page. Staff any row; professor own topic; student own group. */
  async getOne(actor: { id: number; role: string }, id: number) {
    const row = await prisma.application.findUnique({ where: { id }, include });
    if (!row) throw new AppError(404, "Application not found.", "NOT_FOUND");
    if (actor.role === "staff") return shapeApplication(row);
    if (actor.role === "teacher" && row.topic.ownerId === actor.id) return shapeApplication(row);
    if (actor.role === "student") {
      const membership = await prisma.groupMember.findUnique({ where: { userId: actor.id } });
      if (membership && membership.groupId === row.groupId && membership.inviteStatus === "accepted") {
        return shapeApplication(row);
      }
    }
    throw new AppError(403, "You cannot view this application.", "FORBIDDEN");
  },

  async forGroup(userId: number) {
    const membership = await prisma.groupMember.findUnique({ where: { userId } });
    if (!membership || membership.inviteStatus !== "accepted") return [];
    const rows = await prisma.application.findMany({
      where: { groupId: membership.groupId },
      include,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(shapeApplication);
  },

  async forTeacher(teacherId: number, status: "pending" | "accepted" | "rejected") {
    const rows = await prisma.application.findMany({
      where: { status, topic: { ownerId: teacherId } },
      include,
      orderBy: { createdAt: "asc" },
    });
    return rows.map(shapeApplication);
  },

  async staffList() {
    const rows = await prisma.application.findMany({ include, orderBy: { createdAt: "desc" } });
    return rows.map(shapeApplication);
  },

  async acceptedAll() {
    const rows = await prisma.application.findMany({
      where: { status: "accepted" },
      include,
      orderBy: { decidedAt: "desc" },
    });
    return rows.map(shapeApplication);
  },

  /** Spreadsheet columns. Professors download without Group number; staff keep the default. */
  exportRows(rows: ReturnType<typeof shapeApplication>[], options?: { includeGroupNumber?: boolean }) {
    const includeGroupNumber = options?.includeGroupNumber !== false;
    return {
      headers: [
        ...(includeGroupNumber ? ["Group number"] : []),
        "Group",
        "Programme",
        "Course",
        "Leader",
        "Leader EID",
        "Members",
        "Topic",
        "Supervisor",
        "Supervisor EID",
        "Status",
        "Submitted",
        "Decided",
      ],
      rows: rows.map((row) => [
        ...(includeGroupNumber ? [row.group.groupNumber ?? ""] : []),
        row.group.name,
        row.group.programme,
        row.group.course,
        row.group.leader.name,
        row.group.leader.eid,
        row.group.members.map((member) => `${member.name} (${member.eid})`).join("; "),
        row.topic.title,
        row.topic.owner.name,
        row.topic.owner.eid,
        row.status,
        row.createdAt,
        row.decidedAt ?? "",
      ]),
    };
  },

  async apply(leaderId: number, topicId: number) {
    if (!(await settingsService.applicationsOpen())) {
      throw new AppError(400, "Applications are closed.", "APPLICATIONS_CLOSED");
    }
    const round = await settingsService.getStartedRound();
    const group = await prisma.projectGroup.findFirst({
      where: { leaderId },
      include: { leader: true, members: { include: { user: true } } },
    });
    if (!group) throw new AppError(400, "Form a group first. Only the group leader can apply.", "NO_GROUP");
    const liveTerm = await settingsService.requireLiveTerm();
    const offTerm = [group.leader, ...group.members.map((member) => member.user)].find(
      (person) => person.term && person.term !== liveTerm,
    );
    if (offTerm) {
      throw new AppError(
        400,
        `${offTerm.eid} is not on ${termLabel(liveTerm)}. Groups cannot apply across Sem B and Summer.`,
        "WRONG_TERM",
      );
    }
    if (group.members.some((member) => member.inviteStatus !== "accepted")) {
      throw new AppError(
        400,
        "Every group member must accept the invitation before you can apply.",
        "INVITES_PENDING",
      );
    }
    const placed = await prisma.application.findFirst({ where: { groupId: group.id, status: "accepted" } });
    if (placed) throw new AppError(400, "Your group is already placed.", "ALREADY_PLACED");
    const liveThisRound = await prisma.application.findFirst({
      where: { groupId: group.id, round, status: { in: ["pending", "accepted"] } },
    });
    if (liveThisRound?.status === "accepted") {
      throw new AppError(400, "Your group is already placed.", "ALREADY_PLACED");
    }
    if (liveThisRound?.status === "pending") {
      throw new AppError(
        400,
        "Your group already applied to a topic this round. Withdraw it first, or apply to another topic if it is rejected.",
        "ALREADY_APPLIED",
      );
    }
    const memberIds = group.members.map((member) => member.userId);
    if (await wasRejectedFromTopic(topicId, memberIds)) {
      throw new AppError(400, "Your group was rejected from that topic. It is not available again.", "TOPIC_REJECTED");
    }
    const topic = await prisma.topic.findUnique({ where: { id: topicId }, include: { owner: true } });
    if (!topic || !topic.visibleToStudents) {
      throw new AppError(400, "That topic is not open for applications.", "TOPIC_HIDDEN");
    }
    if (!sameTopicAudience(topic, group)) {
      throw new AppError(400, await wrongProgrammeMessage(), "WRONG_PROGRAMME");
    }
    const taken = await prisma.application.count({
      where: { topicId, status: { in: ["accepted", "pending"] } },
    });
    if (taken >= topic.groupQuota) {
      throw new AppError(400, "That topic has no remaining group places.", "QUOTA_FULL");
    }
    const row = await prisma.application.create({
      data: { groupId: group.id, topicId, round, status: "pending" },
      include,
    });
    await notifyUser(TemplateName.applicationSubmitted, row.topic.owner, {
      ...mailExtras(row),
      student_firstname: row.group.leader.firstName,
      student_lastname: row.group.leader.lastName,
    });
    return shapeApplication(row);
  },

  async withdraw(leaderId: number, applicationId: number) {
    const row = await prisma.application.findFirst({
      where: { id: applicationId, group: { leaderId } },
    });
    if (!row) throw new AppError(404, "Application not found.", "NOT_FOUND");
    if (row.status !== "pending") {
      throw new AppError(400, "Only a waiting application can be withdrawn.", "NOT_PENDING");
    }
    await prisma.application.update({
      where: { id: applicationId },
      data: { status: "withdrawn", decidedAt: new Date() },
    });
    return { ok: true };
  },

  async accept(teacherId: number, applicationId: number) {
    if (!(await settingsService.selectOpen())) {
      throw new AppError(400, "The accept/reject stage is not open today. Ask staff to set those dates.", "SELECT_CLOSED");
    }
    const existing = await prisma.application.findFirst({
      where: { id: applicationId, status: "pending", topic: { ownerId: teacherId } },
      include,
    });
    if (!existing) throw new AppError(404, "Application not found.", "NOT_FOUND");
    await quotaService.assertCanAcceptGroup(teacherId);
    const result = await decideAccept(existing, false);
    await notifyWithdrawnOwners(result.withdrawn, result.accepted.topic.title);
    return shapeApplication(result.accepted);
  },

  async reject(teacherId: number, applicationId: number) {
    if (!(await settingsService.selectOpen())) {
      throw new AppError(400, "The accept/reject stage is not open today. Ask staff to set those dates.", "SELECT_CLOSED");
    }
    const existing = await prisma.application.findFirst({
      where: { id: applicationId, status: { in: ["pending", "accepted"] }, topic: { ownerId: teacherId } },
      include,
    });
    if (!existing) throw new AppError(404, "Application not found.", "NOT_FOUND");
    const updated = await prisma.application.update({
      where: { id: applicationId },
      data: { status: "rejected", decidedAt: new Date() },
      include,
    });
    return shapeApplication(updated);
  },

  /** Undo a reject: the group is accepted again if a place remains. */
  async reaccept(teacherId: number, applicationId: number) {
    if (!(await settingsService.selectOpen())) {
      throw new AppError(400, "The accept/reject stage is not open today. Ask staff to set those dates.", "SELECT_CLOSED");
    }
    const existing = await prisma.application.findFirst({
      where: { id: applicationId, status: "rejected", topic: { ownerId: teacherId } },
      include,
    });
    if (!existing) throw new AppError(404, "Application not found.", "NOT_FOUND");
    await quotaService.assertCanAcceptGroup(teacherId);
    const result = await decideAccept(existing, existing.placedByStaff);
    await notifyWithdrawnOwners(result.withdrawn, result.accepted.topic.title);
    return shapeApplication(result.accepted);
  },

  /**
   * Staff records a leftover placement. The topic’s professor is not emailed.
   * Students are emailed. Any other waiting application for those students is withdrawn.
   */
  async staffPlace(groupId: number, topicId: number) {
    const group = await prisma.projectGroup.findUnique({
      where: { id: groupId },
      include: { members: { include: { user: userPublic } }, leader: userPublic },
    });
    if (!group) throw new AppError(404, "Group not found.", "NOT_FOUND");
    const liveTerm = await settingsService.requireLiveTerm();
    const offTerm = [group.leader, ...group.members.map((member) => member.user)].find(
      (person) => person.term && person.term !== liveTerm,
    );
    if (offTerm) {
      throw new AppError(
        400,
        `${offTerm.eid} is not on ${termLabel(liveTerm)}. Place leftover groups only in the live term.`,
        "WRONG_TERM",
      );
    }
    const placed = await prisma.application.findFirst({ where: { groupId, status: "accepted" } });
    if (placed) throw new AppError(400, "This group is already placed.", "ALREADY_PLACED");
    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic) throw new AppError(404, "Topic not found.", "NOT_FOUND");
    if (!sameTopicAudience(topic, group)) {
      throw new AppError(400, await wrongProgrammeMessage(), "WRONG_PROGRAMME");
    }
    await quotaService.assertCanAcceptGroup(topic.ownerId);

    const same = await prisma.application.findFirst({
      where: { groupId, topicId, status: "pending" },
      include,
    });
    if (same) {
      const result = await decideAccept(same, true);
      await notifyMembers(TemplateName.applicationAccepted, result.accepted);
      await notifyWithdrawnOwners(result.withdrawn, result.accepted.topic.title);
      return shapeApplication(result.accepted);
    }

    const now = new Date();
    const created = await prisma.$transaction(async (tx) => {
      const slots = await tx.application.count({ where: { topicId, status: "accepted" } });
      const pendingHere = await tx.application.count({ where: { topicId, status: "pending" } });
      if (slots + pendingHere >= topic.groupQuota) {
        throw new AppError(400, "That topic has no remaining group places.", "QUOTA_FULL");
      }
      const row = await tx.application.create({
        data: {
          groupId,
          topicId,
          round: await settingsService.getStartedRound(),
          status: "accepted",
          placedByStaff: true,
          decidedAt: now,
        },
        include,
      });
      const memberIds = group.members.map((member) => member.userId);
      const withdrawn = await withdrawOtherPending(tx, memberIds, row.id, now);
      return { row, withdrawn };
    });
    await notifyMembers(TemplateName.applicationAccepted, created.row);
    await notifyWithdrawnOwners(created.withdrawn, created.row.topic.title);
    return shapeApplication(created.row);
  },

  /** Students with no accepted group, for leftover placement (Capstone unassigned list). */
  async unassignedStudents() {
    const placed = await prisma.application.findMany({
      where: { status: "accepted" },
      include: { group: { include: { members: true } } },
    });
    const placedIds = [...new Set(placed.flatMap((row) => row.group.members.map((member) => member.userId)))];
    return prisma.user.findMany({
      where: placedIds.length ? { role: "student", id: { notIn: placedIds } } : { role: "student" },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
  },

  /**
   * After the accept/reject end date: leftover waiting applications become rejected,
   * then every student is emailed the outcome (once per term, from the poller).
   */
  async mailOutcomesAfterSelectDeadline(round?: number) {
    const now = new Date();
    const currentRound = round ?? (await settingsService.getStartedRound());
    await prisma.application.updateMany({
      where: { status: "pending", ...(currentRound > 0 ? { round: currentRound } : {}) },
      data: { status: "rejected", decidedAt: now },
    });
    const rejectedMail = await this.notifyRejectedStudents();
    const placed = await this.notifyAcceptedResults();
    return { ...placed, rejected: rejectedMail };
  },

  async notifyRejectedStudents() {
    const acceptedIds = new Set(
      (
        await prisma.application.findMany({
          where: { status: "accepted" },
          include: { group: { include: { members: true } } },
        })
      ).flatMap((row) => row.group.members.map((member) => member.userId)),
    );
    const rows = await prisma.application.findMany({
      where: { status: "rejected" },
      include,
      orderBy: { id: "asc" },
    });
    const emailed = new Set<number>();
    for (const row of rows) {
      for (const member of row.group.members) {
        if (acceptedIds.has(member.user.id) || emailed.has(member.user.id)) continue;
        emailed.add(member.user.id);
        await notifyUser(TemplateName.applicationRejected, member.user, mailExtras(row));
      }
    }
    return emailed.size;
  },

  /** Staff bulk result mail: every accepted student, then one list per professor. */
  async notifyAcceptedResults() {
    const rows = await prisma.application.findMany({
      where: { status: "accepted" },
      include,
      orderBy: { id: "asc" },
    });
    const emailed = new Set<number>();
    for (const row of rows) {
      for (const member of row.group.members) {
        if (emailed.has(member.user.id)) continue;
        emailed.add(member.user.id);
        await notifyUser(TemplateName.projectResult, member.user, {
          ...mailExtras(row),
          student_name: personDisplayName(member.user.firstName, member.user.lastName),
        });
      }
    }
    const byTeacher = new Map<number, AppRow[]>();
    for (const row of rows) {
      const list = byTeacher.get(row.topic.ownerId) ?? [];
      list.push(row);
      byTeacher.set(row.topic.ownerId, list);
    }
    let teachers = 0;
    for (const list of byTeacher.values()) {
      const owner = list[0].topic.owner;
      const project_list = list
        .map((row) => `${row.topic.title}: ${row.group.name} (${membersText(row.group.members)})`)
        .join("\n");
      await notifyUser(TemplateName.projectResultSupervisor, owner, {
        supervisor_name: teacherDisplayName(owner.firstName, owner.lastName),
        project_list,
      });
      teachers += 1;
    }
    return { students: emailed.size, teachers };
  },

  async notifyUnassigned() {
    const students = await applicationService.unassignedStudents();
    for (const student of students) {
      await notifyUser(TemplateName.unassignedReminder, student, {
        student_name: personDisplayName(student.firstName, student.lastName),
      });
    }
    return { sent: students.length };
  },

  async deleteMany(ids: number[]) {
    const uniqueIds = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))];
    if (uniqueIds.length === 0) {
      throw new AppError(400, "Select at least one application.", "NOTHING_SELECTED");
    }
    const result = await prisma.application.updateMany({
      where: { id: { in: uniqueIds } },
      data: { status: "withdrawn", decidedAt: new Date() },
    });
    return { deleted: result.count };
  },
};

async function decideAccept(existing: AppRow, placedByStaff: boolean) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const topic = await tx.topic.findUnique({ where: { id: existing.topicId } });
    if (!topic) throw new AppError(404, "Topic not found.", "NOT_FOUND");
    const acceptedCount = await tx.application.count({
      where: { topicId: existing.topicId, status: "accepted" },
    });
    if (acceptedCount >= topic.groupQuota) {
      throw new AppError(400, "That topic has no remaining group places.", "QUOTA_FULL");
    }
    const accepted = await tx.application.update({
      where: { id: existing.id },
      data: { status: "accepted", placedByStaff, decidedAt: now },
      include,
    });
    const memberIds = existing.group.members.map((member) => member.userId);
    const withdrawn = await withdrawOtherPending(tx, memberIds, existing.id, now);
    return { accepted, withdrawn };
  });
}
