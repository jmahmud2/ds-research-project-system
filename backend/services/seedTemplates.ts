/**
 * Overwrites stock email templates on every API start so product copy stays current.
 * Staff edits in Email Templates are replaced on the next restart unless this list is updated.
 */
import { prisma } from "../database/index.js";
import { TemplateName } from "../utils/templateNames.js";

const TEMPLATES = [
  {
    name: TemplateName.groupInvite,
    subject: "Invitation to join a research project group",
    body: `Dear {student_name},

{proposer_name} has invited you to join the group {group_name} for the research project course.

Please log in to the DS Research Project System and accept or decline this invitation under Invitations. The leader can apply to a topic only after every member has accepted.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.groupInviteAccepted,
    subject: "Group invitation accepted for {group_name}",
    body: `Dear {name},

{student_name} has accepted the invitation to join {group_name}, proposed by {proposer_name}.

Please log in to the DS Research Project System. The leader can apply to a faculty topic only after every member has accepted.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },

  {
    name: TemplateName.sendPassword,
    subject: "Your login details for the DS Research Project System",
    body: `Dear {name},

An account has been prepared for you on the DS Research Project System.

Username (EID): {EID}
Password: {password}

Staff and professors use their EID as the default password. Students use their Student ID. You can keep that password or change it later from your account menu.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.forgotPassword,
    subject: "Your new DS Research Project System password",
    body: `Dear {name},

A new password has been issued for your DS Research Project System account.

Password: {password}

You can keep this password or change it later from your account menu.

Log in here: {system_link}

The user manual for your role is attached.

If you did not request a reset, contact the Department of Data Science.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.applicationSubmitted,
    subject: "New research project application from {group_name}",
    body: `Dear Professor {supervisor_name},

The group {group_name}, led by {leader_name} ({EID}), has applied to your topic.

Topic: {topic_title}
Course: {course}
Members: {members}

Please log in to accept or reject the application.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.applicationAccepted,
    subject: "Your research project group has been accepted",
    body: `Dear {name},

The professor accept/reject window has closed. Your group has been accepted for:

Topic: {topic_title}
Group: {group_name}
Supervisor: {supervisor_name}

Course registration is handled outside this system.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.applicationRejected,
    subject: "Your research project application was not accepted",
    body: `Dear {name},

The professor accept/reject window has closed. Your group was not accepted for:

Topic: {topic_title}
Group: {group_name}
Supervisor: {supervisor_name}

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.applicationWithdrawn,
    subject: "A research project application was withdrawn ({group_name})",
    body: `Dear Professor {supervisor_name},

The group {group_name} had also applied to your topic:

Topic: {topic_title}

That group has been placed on another topic ({accepted_topic_title}). This waiting application has been withdrawn automatically. You do not need to accept or reject it.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.applicationsWindowOpen,
    subject: "You may now apply for a research project",
    body: `Dear {name},

The research project application window is open for {academic_year} {term}. Please log in, form your group, and apply to one faculty topic. You register for the course only after a supervisor accepts your group.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.projectResult,
    subject: "Your research project placement",
    body: `Dear {student_name},

You have been placed on the following research project:

Topic: {topic_title}
Group: {group_name}
Supervisor: Professor {supervisor_name}

Please log in to the DS Research Project System to view the details.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.projectResultSupervisor,
    subject: "Accepted research project groups",
    body: `Dear Professor {supervisor_name},

Please find the groups accepted on your research project topics:

{project_list}

You can review the same list under Accepted Groups after you log in.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.unassignedReminder,
    subject: "You do not yet have a research project placement",
    body: `Dear {student_name},

You do not yet have an accepted research project group. Please log in, form or join a group, and apply while applications are open. Staff may also record a leftover placement.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
  {
    name: TemplateName.teacherQuotaAllocated,
    subject: "Your research project group quota for {year_label}",
    body: `Dear {name},

Staff have allocated your supervision quota for academic year {year_label}.

Allocated groups: {allocated}

This is the total number of groups you may supervise across all of your topics this term. Please log in to Topic Management and set each topic’s group quota so the sum does not exceed this allowance. After a term is archived, staff allocate quota again before the next term.

Log in here: {system_link}

The user manual for your role is attached.

Regards,
Department of Data Science
City University of Hong Kong
`,
  },
];

const RETIRED = [
  "Proposal Submitted",
  "Proposal Accepted",
  "Proposal Rejected",
  "Proposal Window Open",
  "Proposal Withdrawn After Accept",
  "Staff Placement",
];

export async function seedEmailTemplates() {
  for (const template of TEMPLATES) {
    await prisma.emailTemplate.upsert({
      where: { name: template.name },
      create: template,
      update: { subject: template.subject, body: template.body },
    });
  }
  await prisma.emailTemplate.deleteMany({ where: { name: { in: RETIRED } } });
}
