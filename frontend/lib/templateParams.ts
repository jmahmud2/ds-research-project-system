/** Placeholder names staff can insert when editing an email template. */
const KNOWN: Record<string, string[]> = {
  "Send Password": ["name", "firstname", "lastname", "EID", "password", "system_link"],
  "Forgot Password": ["name", "firstname", "lastname", "password", "system_link"],
  "Application Submitted": [
    "supervisor_name",
    "leader_name",
    "group_name",
    "EID",
    "topic_title",
    "course",
    "members",
    "system_link",
  ],
  "Application Accepted": ["name", "supervisor_name", "topic_title", "group_name", "system_link"],
  "Application Rejected": ["name", "supervisor_name", "topic_title", "group_name", "system_link"],
  "Application Withdrawn After Accept": [
    "supervisor_name",
    "group_name",
    "topic_title",
    "accepted_topic_title",
    "system_link",
  ],
  "Applications Window Open": ["name", "firstname", "lastname", "academic_year", "term", "system_link"],
  "Project Result": ["student_name", "topic_title", "group_name", "supervisor_name", "system_link"],
  "Project Result Supervisor": ["supervisor_name", "project_list", "system_link"],
  "Unassigned Students Reminder": ["student_name", "system_link"],
  "Group Invitation": [
    "student_name",
    "proposer_name",
    "group_name",
    "system_link",
  ],
  "Group Invite Accepted": [
    "name",
    "student_name",
    "proposer_name",
    "group_name",
    "system_link",
  ],
};

export function templateParameters(name: string, subject: string, body: string) {
  const fromCopy = [...`${subject} ${body}`.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
  const known = KNOWN[name] ?? [];
  return [...new Set([...known, ...fromCopy])];
}

export function fillTemplate(text: string, params: Record<string, string>) {
  let out = text;
  for (const [key, value] of Object.entries(params).sort((a, b) => b[0].length - a[0].length)) {
    out = out.replaceAll(`{${key}}`, value);
  }
  return out;
}
