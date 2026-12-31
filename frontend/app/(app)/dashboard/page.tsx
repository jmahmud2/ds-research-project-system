"use client";

/** Home after login. Cards follow the signed-in role. */
import Link from "next/link";
import { PageCrumb } from "@/components/PageChrome";
import { Button } from "@/components/ui";
import { useSession } from "@/lib/session";

const STAFF = [
  ["User Management", "Add staff, professors, and students. Students need a programme and its locked course.", "Go to User Management", "/staff/users"],
  ["Programme Management", "Programme name, course code, and group size on one page. Change a course code here.", "Go to Programme Management", "/staff/programmes"],
  ["Stage Management", "Set the academic year. Enable and start allocation rounds (topic entry in round 1 only). End the session, then archive the term (you can undo an accidental archive).", "Go to Stage Management", "/staff/stages"],
  ["Supervision Quota", "Allocate how many groups each professor may supervise this term (reset to 0 when the session ends), and mark professors Active or Inactive.", "Go to Supervision Quota", "/staff/quotas"],
  ["Topic Management", "Add, upload, show, or hide faculty topics at any time. Each topic is for one programme.", "Go to Topic Management", "/staff/topics"],
  ["Applications", "Every group application this term.", "Go to Applications", "/staff/applications"],
  ["Accepted Groups", "Groups a supervisor accepted. Group numbers are assigned automatically; you can override them. Email results, download the list, and place leftover students.", "Go to Accepted Groups", "/staff/accepted"],
  ["Academic Year", "View archived student projects by academic year. Sem B and Summer share one year. Upload a previous year if needed.", "Go to Academic Year", "/staff/archives"],
  ["User Manual Management", "Upload, preview, or replace the Staff, Professor, and Student PDF manuals.", "Go to User Manual Management", "/staff/manuals"],
  ["Email Templates", "Edit the subject and body of the stock emails.", "Go to Email Templates", "/staff/templates"],
  ["Email Log", "See what was sent, then resend or download the log.", "Go to Email Log", "/staff/logs"],
];

const TEACHER = [
  ["Topic Management", "Add or edit your research project topics. Mark each as MSDS or MSAIFS.", "Go to Topic Management", "/teacher/topics"],
  ["Select Groups", "Accept or reject group applications. Students are emailed after this stage’s end date.", "Go to Select Groups", "/teacher/inbox"],
  ["Rejected Groups", "Review applications you rejected. Reaccept if you rejected a group by mistake.", "Go to Rejected Groups", "/teacher/rejected"],
  ["Accepted Groups", "See groups you have confirmed. Reject if you accepted a group by mistake.", "Go to Accepted Groups", "/teacher/accepted"],
];

const STUDENT = [
  ["My Group", "The leader enters every member’s EID, SID, surname, given names, and email. Members then accept the invitation. Group size follows your programme.", "Go to My Group", "/student/group"],
  ["Invitations", "Accept or decline invitations to join a group.", "Go to Invitations", "/student/invites"],
  ["Topics", "Browse topics for your programme only (MSDS or MSAIFS). Select a row to read the description and apply.", "Go to Topics", "/student/topics"],
  ["Apply", "The leader chooses one topic this round, reads the description, then applies. If rejected, apply to another topic in the same round.", "Go to Apply", "/student/apply"],
  ["My Applications", "See the group’s applications. The leader can withdraw a waiting one.", "Go to My Applications", "/student/applications"],
];

export default function DashboardPage() {
  const me = useSession();
  const role = me?.user.role ?? "";
  if (!role) return <p className="text-slate-500">Loading…</p>;

  const cards = role === "student" ? STUDENT : role === "teacher" ? TEACHER : STAFF;
  const title = role === "student" ? "Student Dashboard" : role === "teacher" ? "Professor Dashboard" : "Staff Dashboard";

  return (
    <div className="flex min-h-0 flex-col">
      <PageCrumb items={[title]} />
      <h1 className="mb-3 text-xl font-semibold lg:text-2xl">{title}</h1>

      <ul className="overflow-hidden rounded-xl border border-slate-200 bg-white sm:hidden">
        {cards.map(([heading, , , href]) => (
          <li key={href} className="border-t border-slate-100 first:border-t-0">
            <Link href={href} className="flex items-center justify-between gap-3 px-4 py-3.5 text-slate-800">
              <span className="font-medium">{heading}</span>
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>

      <div className={`hidden min-h-0 flex-1 gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-3 ${cards.length >= 8 ? "lg:grid-rows-4" : ""}`}>
        {cards.map(([heading, copy, action, href]) => (
          <section key={href} className="flex min-h-0 flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-base font-semibold text-slate-800">{heading}</h2>
            <p className="mt-1 line-clamp-3 flex-1 text-sm leading-snug text-slate-600">{copy}</p>
            <Link href={href} className="mt-3">
              <Button className="px-3 py-1.5">{action}</Button>
            </Link>
          </section>
        ))}
      </div>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#0e7490]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}
