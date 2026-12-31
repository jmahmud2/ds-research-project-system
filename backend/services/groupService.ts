/**
 * Leader-led project groups. The leader types every member’s EID, SID, surname, given names, and email
 * (including their own). Those fields must match User Management. Group size is set on Programme Management.
 * Everyone must be a student on the same course, not already in another live group,
 * and not already accepted on a topic. Other members receive an invitation; the leader may apply
 * only after every member has accepted.
 */
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { groupBounds } from "../utils/groups.js";
import { assertProgrammeCoursePair } from "../utils/programmeCourse.js";
import { normalizeLastName, personDisplayName } from "../utils/names.js";
import { TemplateName } from "../utils/templateNames.js";
import { notifyUser } from "./notify.js";
import { settingsService } from "./settingsService.js";
import { termLabel } from "../utils/term.js";

export type GroupMemberInput = {
  eid: string;
  studentId: string;
  givenNames: string;
  surname: string;
  email: string;
};

function sameText(left: string | null | undefined, right: string | null | undefined) {
  return (left ?? "").trim().toLowerCase() === (right ?? "").trim().toLowerCase();
}

function assertPersonMatches(
  person: GroupMemberInput,
  user: { eid: string; firstName: string; lastName: string; email: string; studentId: string | null },
  label: string,
) {
  if (!sameText(person.eid, user.eid)) {
    throw new AppError(400, `${label} EID does not match the student record.`, "PERSON_MISMATCH");
  }
  if (!sameText(person.givenNames, user.firstName)) {
    throw new AppError(400, `${label} given names must match the student record.`, "PERSON_MISMATCH");
  }
  if (normalizeLastName(person.surname) !== normalizeLastName(user.lastName)) {
    throw new AppError(400, `${label} surname must match the student record.`, "PERSON_MISMATCH");
  }
  if (user.studentId && !sameText(person.studentId, user.studentId)) {
    throw new AppError(400, `${label} SID does not match the student record.`, "PERSON_MISMATCH");
  }
  if (person.studentId.trim() && !user.studentId) {
    throw new AppError(400, `${label} SID does not match the student record.`, "PERSON_MISMATCH");
  }
  if (!sameText(person.email, user.email)) {
    throw new AppError(400, `${label} email does not match the student record.`, "PERSON_MISMATCH");
  }
}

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
    term: true,
  },
} as const;

const include = {
  leader: userPublic,
  members: { include: { user: userPublic }, orderBy: { id: "asc" as const } },
} as const;

export function shapeGroup(group: {
  id: number;
  name: string;
  groupNumber?: string | null;
  course: string;
  programme: string;
  createdAt: Date;
  leader: { id: number; eid: string; firstName: string; lastName: string };
  members: {
    inviteStatus?: "pending" | "accepted" | "declined";
    user: {
      id: number;
      eid: string;
      studentId: string | null;
      email: string;
      firstName: string;
      lastName: string;
      course: string | null;
      programme: string | null;
    };
  }[];
}) {
  const members = group.members.map((member) => ({
    id: member.user.id,
    eid: member.user.eid,
    studentId: member.user.studentId,
    email: member.user.email,
    name: personDisplayName(member.user.firstName, member.user.lastName),
    inviteStatus: member.inviteStatus ?? "accepted",
    course: member.user.course,
    programme: member.user.programme,
  }));
  return {
    id: group.id,
    name: group.name,
    groupNumber: group.groupNumber ?? null,
    course: group.course,
    programme: group.programme,
    createdAt: group.createdAt.toISOString(),
    ready: members.length > 0 && members.every((member) => member.inviteStatus === "accepted"),
    leader: {
      id: group.leader.id,
      eid: group.leader.eid,
      name: personDisplayName(group.leader.firstName, group.leader.lastName),
    },
    members,
  };
}

function memberLine(user: { firstName: string; lastName: string; eid: string }) {
  return `${personDisplayName(user.firstName, user.lastName)} (${user.eid})`;
}

export function membersText(
  members: { user: { firstName: string; lastName: string; eid: string } }[],
) {
  return members.map((member) => memberLine(member.user)).join("; ");
}

export const groupService = {
  async mine(userId: number) {
    const membership = await prisma.groupMember.findUnique({
      where: { userId },
      include: { group: { include } },
    });
    if (!membership || membership.inviteStatus !== "accepted") return null;
    const groupNumber = await this.ensureNumber(membership.group);
    return shapeGroup({ ...membership.group, groupNumber });
  },

  async pendingInvites(userId: number) {
    const rows = await prisma.groupMember.findMany({
      where: { userId, inviteStatus: "pending" },
      include: { group: { include: { leader: userPublic } } },
      orderBy: { id: "asc" },
    });
    return rows.map((row) => ({
      id: row.id,
      groupName: row.group.name,
      course: row.group.course,
      invitedBy: personDisplayName(row.group.leader.firstName, row.group.leader.lastName),
      invitedByEid: row.group.leader.eid,
    }));
  },

  async respondToInvite(userId: number, membershipId: number, accept: boolean) {
    const row = await prisma.groupMember.findFirst({
      where: { id: membershipId, userId },
      include: { user: userPublic, group: { include: { leader: userPublic, members: { include: { user: userPublic } } } } },
    });
    if (!row) throw new AppError(404, "Invitation not found.", "NOT_FOUND");
    if (row.inviteStatus !== "pending") {
      throw new AppError(400, "This invitation has already been answered.", "INVITE_CLOSED");
    }
    if (accept) {
      await prisma.groupMember.update({
        where: { id: row.id },
        data: { inviteStatus: "accepted", respondedAt: new Date() },
      });
      const extras = {
        group_name: row.group.name,
        proposer_name: personDisplayName(row.group.leader.firstName, row.group.leader.lastName),
        student_name: personDisplayName(row.user.firstName, row.user.lastName),
        student_firstname: row.user.firstName,
        student_lastname: row.user.lastName,
      };
      await notifyUser(TemplateName.groupInviteAccepted, row.group.leader, extras);
      await notifyUser(TemplateName.groupInviteAccepted, row.user, extras);
      const group = await prisma.projectGroup.findUnique({ where: { id: row.groupId }, include });
      return { accepted: true, group: group ? shapeGroup(group) : null };
    }
    await prisma.projectGroup.delete({ where: { id: row.groupId } });
    return { accepted: false, group: null };
  },

  /** Next unused integer for this course (1, 2, 3…). Non-numeric staff overrides are ignored when counting. */
  async nextNumber(course: string) {
    const rows = await prisma.projectGroup.findMany({
      where: { course, groupNumber: { not: null } },
      select: { groupNumber: true },
    });
    let max = 0;
    for (const row of rows) {
      const raw = (row.groupNumber ?? "").trim();
      if (!/^\d+$/.test(raw)) continue;
      const n = Number(raw);
      if (n > max) max = n;
    }
    let candidate = String(max + 1);
    while (await prisma.projectGroup.findFirst({ where: { course, groupNumber: candidate } })) {
      candidate = String(Number(candidate) + 1);
    }
    return candidate;
  },

  async ensureNumber(group: { id: number; course: string; groupNumber: string | null }) {
    if (group.groupNumber) return group.groupNumber;
    const groupNumber = await this.nextNumber(group.course);
    try {
      await prisma.projectGroup.update({ where: { id: group.id }, data: { groupNumber } });
      return groupNumber;
    } catch (error) {
      if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
        const retry = await this.nextNumber(group.course);
        await prisma.projectGroup.update({ where: { id: group.id }, data: { groupNumber: retry } });
        return retry;
      }
      throw error;
    }
  },

  /** Staff official group number. Unique per course. Empty string clears it. */
  async setNumber(groupId: number, raw: string) {
    const group = await prisma.projectGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new AppError(404, "Group not found.", "NOT_FOUND");
    const groupNumber = raw.trim() || null;
    if (groupNumber && groupNumber.length > 32) {
      throw new AppError(400, "Group number must be 32 characters or fewer.", "NUMBER_TOO_LONG");
    }
    if (groupNumber) {
      const clash = await prisma.projectGroup.findFirst({
        where: { course: group.course, groupNumber, id: { not: groupId } },
      });
      if (clash) {
        throw new AppError(400, "That group number is already used on this course.", "DUPLICATE_NUMBER");
      }
    }
    try {
      const updated = await prisma.projectGroup.update({
        where: { id: groupId },
        data: { groupNumber },
        include,
      });
      return shapeGroup(updated);
    } catch (error) {
      if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
        throw new AppError(400, "That group number is already used on this course.", "DUPLICATE_NUMBER");
      }
      throw error;
    }
  },

  /** Groups that are not yet placed, for a staff leftover placement. */
  async unplaced() {
    const rows = await prisma.projectGroup.findMany({
      where: {
        applications: { none: { status: "accepted" } },
        members: { none: { inviteStatus: { not: "accepted" } } },
      },
      include,
      orderBy: { name: "asc" },
    });
    const numbered = [];
    for (const row of rows) {
      const groupNumber = await this.ensureNumber(row);
      numbered.push(shapeGroup({ ...row, groupNumber }));
    }
    return numbered;
  },

  async create(leaderId: number, input: { name: string; members: GroupMemberInput[] }) {
    const leader = await prisma.user.findUnique({ where: { id: leaderId } });
    if (!leader || leader.role !== "student") {
      throw new AppError(400, "Only a student can form a group.", "NOT_STUDENT");
    }
    if (!leader.course || !leader.programme) {
      throw new AppError(400, "Your programme and course are not set. Ask staff to record them.", "NO_COURSE");
    }
    const liveTerm = await settingsService.requireLiveTerm();
    if (leader.term && leader.term !== liveTerm) {
      throw new AppError(
        400,
        `Your account is not on ${termLabel(liveTerm)}. Form a group only in the live term.`,
        "WRONG_TERM",
      );
    }
    await assertProgrammeCoursePair(leader.programme, leader.course);
    const bounds = await groupBounds(leader.course);
    const name = input.name.trim();
    if (!name) throw new AppError(400, "Enter a group name.", "NAME_REQUIRED");
    const people = input.members.map((row) => ({
      eid: row.eid.trim(),
      studentId: row.studentId.trim(),
      givenNames: row.givenNames.trim(),
      surname: row.surname.trim(),
      email: row.email.trim(),
    }));
    if (people.some((row) => !row.eid || !row.studentId || !row.givenNames || !row.surname || !row.email)) {
      throw new AppError(
        400,
        "Enter EID, SID, surname, given names, and email for every member, including yourself.",
        "MEMBER_DETAILS_REQUIRED",
      );
    }
    if (people.length !== new Set(people.map((row) => row.eid.toLowerCase())).size) {
      throw new AppError(400, "Each member EID can be listed only once.", "DUPLICATE_MEMBER");
    }
    if (!people.some((row) => row.eid.toLowerCase() === leader.eid.toLowerCase())) {
      throw new AppError(400, "Include your own details in the member list. You are the group leader.", "LEADER_MISSING");
    }
    if (people.length < bounds.min || people.length > bounds.max) {
      const size =
        bounds.min === bounds.max ? `exactly ${bounds.min}` : `${bounds.min} or ${bounds.max}`;
      throw new AppError(400, `${leader.course} groups must have ${size} students.`, "BAD_GROUP_SIZE");
    }
    const already = await prisma.groupMember.findUnique({ where: { userId: leaderId } });
    if (already) throw new AppError(400, "You are already in a group.", "ALREADY_IN_GROUP");

    const users = [];
    for (const [index, person] of people.entries()) {
      const label = person.eid.toLowerCase() === leader.eid.toLowerCase() ? "Your" : `Member ${index + 1}`;
      const user = await prisma.user.findFirst({ where: { eid: person.eid } });
      if (!user || user.role !== "student") {
        throw new AppError(400, `${person.eid} is not a student account.`, "NOT_A_STUDENT");
      }
      assertPersonMatches(person, user, label);
      if ((user.course ?? "").toUpperCase() !== leader.course.toUpperCase()) {
        throw new AppError(400, `${user.eid} is not on ${leader.course}. Every member must take the same course.`, "COURSE_MISMATCH");
      }
      if ((user.programme ?? "").trim() !== leader.programme.trim()) {
        throw new AppError(
          400,
          `${user.eid} is not on ${leader.programme}. Every member must be on the same programme.`,
          "PROGRAMME_MISMATCH",
        );
      }
      if (user.term && user.term !== liveTerm) {
        throw new AppError(
          400,
          `${user.eid} is not on ${termLabel(liveTerm)}. Every member must take the same term.`,
          "WRONG_TERM",
        );
      }
      const membership = await prisma.groupMember.findUnique({ where: { userId: user.id } });
      if (membership) {
        throw new AppError(400, `${user.eid} is already in another group.`, "MEMBER_IN_GROUP");
      }
      const placed = await prisma.application.findFirst({
        where: { status: "accepted", group: { members: { some: { userId: user.id } } } },
      });
      if (placed) {
        throw new AppError(400, `${user.eid} is already accepted on a topic.`, "MEMBER_PLACED");
      }
      users.push(user);
    }

    const groupNumber = await this.nextNumber(leader.course);
    const group = await prisma.projectGroup.create({
      data: {
        name,
        groupNumber,
        leaderId,
        course: leader.course,
        programme: leader.programme,
        members: {
          create: users.map((user) => ({
            userId: user.id,
            inviteStatus: user.id === leaderId ? "accepted" : "pending",
            respondedAt: user.id === leaderId ? new Date() : null,
          })),
        },
      },
      include,
    });
    const leaderName = personDisplayName(leader.firstName, leader.lastName);
    for (const user of users) {
      if (user.id === leaderId) continue;
      await notifyUser(TemplateName.groupInvite, user, {
        group_name: name,
        proposer_name: leaderName,
        proposer_firstname: leader.firstName,
        proposer_lastname: leader.lastName,
        student_firstname: user.firstName,
        student_lastname: user.lastName,
      });
    }
    return shapeGroup(group);
  },

  /** Leader may remove the group until it has been accepted. Waiting applications are removed with it. */
  async remove(leaderId: number, groupId: number) {
    const group = await prisma.projectGroup.findFirst({ where: { id: groupId, leaderId } });
    if (!group) throw new AppError(404, "Group not found.", "NOT_FOUND");
    const accepted = await prisma.application.findFirst({ where: { groupId, status: "accepted" } });
    if (accepted) {
      throw new AppError(400, "This group is already placed. It cannot be removed.", "GROUP_PLACED");
    }
    await prisma.projectGroup.delete({ where: { id: groupId } });
    return { deleted: 1 };
  },
};
