/**
 * Leader-led project groups. The leader lists member EIDs, including their own.
 * DSC6002 is exactly 5 students. DSC6022 is 4 or 5. Everyone must be a student on the same course,
 * not already in another live group, and not already accepted on a topic.
 */
import { prisma } from "../database/index.js";
import { AppError } from "../utils/errors.js";
import { groupBounds } from "../utils/groups.js";
import { personDisplayName } from "../utils/names.js";

const include = {
  leader: true,
  members: { include: { user: true }, orderBy: { id: "asc" as const } },
} as const;

export function shapeGroup(group: {
  id: number;
  name: string;
  course: string;
  programme: string;
  createdAt: Date;
  leader: { id: number; eid: string; firstName: string; lastName: string };
  members: {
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
  return {
    id: group.id,
    name: group.name,
    course: group.course,
    programme: group.programme,
    createdAt: group.createdAt.toISOString(),
    leader: {
      id: group.leader.id,
      eid: group.leader.eid,
      name: personDisplayName(group.leader.firstName, group.leader.lastName),
    },
    members: group.members.map((member) => ({
      id: member.user.id,
      eid: member.user.eid,
      studentId: member.user.studentId,
      email: member.user.email,
      name: personDisplayName(member.user.firstName, member.user.lastName),
      course: member.user.course,
      programme: member.user.programme,
    })),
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
    if (!membership) return null;
    return shapeGroup(membership.group);
  },

  /** Groups that are not yet placed, for a staff leftover placement. */
  async unplaced() {
    const rows = await prisma.projectGroup.findMany({
      where: { applications: { none: { status: "accepted" } } },
      include,
      orderBy: { name: "asc" },
    });
    return rows.map(shapeGroup);
  },

  async create(leaderId: number, input: { name: string; memberEids: string[] }) {
    const leader = await prisma.user.findUnique({ where: { id: leaderId } });
    if (!leader || leader.role !== "student") {
      throw new AppError(400, "Only a student can form a group.", "NOT_STUDENT");
    }
    if (!leader.course || !leader.programme) {
      throw new AppError(400, "Your programme and course are not set. Ask staff to record them.", "NO_COURSE");
    }
    const bounds = groupBounds(leader.course);
    const name = input.name.trim();
    if (!name) throw new AppError(400, "Enter a group name.", "NAME_REQUIRED");
    const eids = input.memberEids.map((eid) => eid.trim()).filter(Boolean);
    if (eids.length !== new Set(eids.map((eid) => eid.toLowerCase())).size) {
      throw new AppError(400, "Each member EID can be listed only once.", "DUPLICATE_MEMBER");
    }
    if (!eids.some((eid) => eid.toLowerCase() === leader.eid.toLowerCase())) {
      throw new AppError(400, "Include your own EID in the member list. You are the group leader.", "LEADER_MISSING");
    }
    if (eids.length < bounds.min || eids.length > bounds.max) {
      const size =
        bounds.min === bounds.max ? `exactly ${bounds.min}` : `${bounds.min} or ${bounds.max}`;
      throw new AppError(400, `${leader.course} groups must have ${size} students.`, "BAD_GROUP_SIZE");
    }
    const already = await prisma.groupMember.findUnique({ where: { userId: leaderId } });
    if (already) throw new AppError(400, "You are already in a group.", "ALREADY_IN_GROUP");

    const users = [];
    for (const eid of eids) {
      const user = await prisma.user.findFirst({ where: { eid } });
      if (!user || user.role !== "student") {
        throw new AppError(400, `${eid} is not a student account.`, "NOT_A_STUDENT");
      }
      if ((user.course ?? "").toUpperCase() !== leader.course.toUpperCase()) {
        throw new AppError(400, `${user.eid} is not on ${leader.course}. Every member must take the same course.`, "COURSE_MISMATCH");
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

    const group = await prisma.projectGroup.create({
      data: {
        name,
        leaderId,
        course: leader.course,
        programme: leader.programme,
        members: { create: users.map((user) => ({ userId: user.id })) },
      },
      include,
    });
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
