/**
 * Overwrites stock email templates on every API start so product copy stays current.
 * Staff edits in Email Templates are replaced on the next restart unless this list is updated.
 */
import { prisma } from "../database/index.js";
import { TemplateName } from "../utils/templateNames.js";

const TEMPLATES = [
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

Professor {supervisor_name} has accepted your group for:

Topic: {topic_title}
Group: {group_name}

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

Professor {supervisor_name} has not accepted your group’s application:

Topic: {topic_title}
Group: {group_name}

Your leader may apply to another topic while applications are open.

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
    name: TemplateName.teacherQuotaAllocated,
    subject: "Your research project group quota for {year_label}",
    body: `Dear {name},

Staff have allocated your supervision quota for academic year {year_label}.

Allocated groups: {allocated}

This is the total number of groups you may supervise across all of your topics in Sem B and Summer. Please log in to Topic Management and set each topic’s group quota so the sum does not exceed this allowance.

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
