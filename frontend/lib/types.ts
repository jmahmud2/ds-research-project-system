/** Shaped topic, group, and application rows returned by the API. */
export type Topic = {
  id: number;
  title: string;
  description: string;
  remarks: string | null;
  programme: string;
  course: string;
  groupQuota: number;
  visibleToStudents: boolean;
  acceptedCount: number;
  pendingCount: number;
  spotsLeft: number;
  createdAt: string;
  owner: { id: number; eid: string; name: string; department: string };
};

export type GroupPerson = {
  id: number;
  eid: string;
  studentId?: string | null;
  email?: string | null;
  name: string;
  inviteStatus?: "pending" | "accepted" | "declined";
  course?: string | null;
  programme?: string | null;
};

export type ProjectGroup = {
  id: number;
  name: string;
  groupNumber: string | null;
  course: string;
  programme: string;
  createdAt: string;
  ready?: boolean;
  leader: { id: number; eid: string; name: string };
  members: GroupPerson[];
};

export type ApplicationStatus = "pending" | "accepted" | "rejected" | "withdrawn";

export type Application = {
  id: number;
  status: ApplicationStatus;
  placedByStaff: boolean;
  createdAt: string;
  decidedAt: string | null;
  group: ProjectGroup;
  topic: {
    id: number;
    title: string;
    description: string;
    remarks?: string | null;
    groupQuota?: number;
    programme?: string;
    course?: string;
    owner: { id: number; eid: string; name: string; department: string };
  };
};

export function statusLabel(status: string) {
  if (status === "pending") return "Waiting";
  if (status === "accepted") return "Accepted";
  if (status === "rejected") return "Rejected";
  if (status === "withdrawn") return "Withdrawn";
  return status;
}

export function memberLine(group: ProjectGroup) {
  return group.members.map((member) => `${member.name} (${member.eid})`).join("; ");
}
