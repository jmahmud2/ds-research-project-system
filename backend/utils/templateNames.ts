/**
 * Canonical Email Template names stored in the database. Staff may edit subject/body but should keep these names.
 */
export const TemplateName = {
  sendPassword: "Send Password",
  forgotPassword: "Forgot Password",
  applicationSubmitted: "Application Submitted",
  applicationAccepted: "Application Accepted",
  applicationRejected: "Application Rejected",
  applicationWithdrawn: "Application Withdrawn After Accept",
  applicationsWindowOpen: "Applications Window Open",
  teacherQuotaAllocated: "Supervision Quota Allocated",
  projectResult: "Project Result",
  projectResultSupervisor: "Project Result Supervisor",
  unassignedReminder: "Unassigned Students Reminder",
  groupInvite: "Group Invitation",
  groupInviteAccepted: "Group Invite Accepted",
} as const;

const LEGACY: Record<string, string> = {
  SendPassword: TemplateName.sendPassword,
  ForgotPassword: TemplateName.forgotPassword,
  "Proposal Window Open": TemplateName.applicationsWindowOpen,
};

export function resolveTemplateName(name: string) {
  const trimmed = name.trim();
  return LEGACY[trimmed] ?? trimmed;
}
