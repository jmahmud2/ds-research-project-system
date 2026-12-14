"use client";

/** Home after login. Cards follow the signed-in role. */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import type { Me } from "@/lib/session";

const STAFF = [
  ["User Management", "Add staff, professors, and students. Students need a programme and a course (DSC6002 or DSC6022).", "Go to User Management", "/staff/users"],
  ["Programme Management", "Master’s programme names. This system starts with MSDS and MSAIFS.", "Go to Programme Management", "/staff/programmes"],
  ["Course Management", "Course codes. This system starts with DSC6002 and DSC6022.", "Go to Course Management", "/staff/courses"],
  ["Stage Management", "Set the academic year. Terms run Sem B, then Summer. Set start and end dates for entering topics, applying, and accepting groups.", "Go to Stage Management", "/staff/stages"],
  ["Supervision Quota", "Allocate how many groups each professor may supervise this term (reset to 0 after each archive), and mark professors Active or Inactive.", "Go to Supervision Quota", "/staff/quotas"],
  ["Topic Management", "Add, upload, show, or hide faculty topics for the current term.", "Go to Topic Management", "/staff/topics"],
  ["Applications", "Every group application this term.", "Go to Applications", "/staff/applications"],
  ["Accepted Groups", "Groups a supervisor accepted. Email results, download the list, and place leftover students.", "Go to Accepted Groups", "/staff/accepted"],
  ["Academic Year", "View archived student projects by academic year. Sem B and Summer share one year. Upload a previous year if needed.", "Go to Academic Year", "/staff/archives"],
  ["User Manual Management", "Upload, preview, or replace the Staff, Professor, and Student PDF manuals.", "Go to User Manual Management", "/staff/manuals"],
  ["Email Templates", "Edit the subject and body of the stock emails.", "Go to Email Templates", "/staff/templates"],
  ["Email Log", "See what was sent, then resend or download the log.", "Go to Email Log", "/staff/logs"],
];

const TEACHER = [
  ["Topic Management", "Add or edit your research project topics.", "Go to Topic Management", "/teacher/topics"],
  ["Select Groups", "Accept or reject group applications. Students are emailed after this stage’s end date.", "Go to Select Groups", "/teacher/inbox"],
  ["Rejected Groups", "Review applications you rejected. Reaccept if you rejected a group by mistake.", "Go to Rejected Groups", "/teacher/rejected"],
  ["Accepted Groups", "See groups you have confirmed. Reject if you accepted a group by mistake.", "Go to Accepted Groups", "/teacher/accepted"],
];

const STUDENT = [
  ["My Group", "The leader enters every member’s EID, SID, surname, given names, and email. Members then accept the invitation. DSC6002 is exactly 5. DSC6022 is 4 or 5.", "Go to My Group", "/student/group"],
  ["Invitations", "Accept or decline invitations to join a group.", "Go to Invitations", "/student/invites"],
  ["Topics", "Faculty topics you can apply to while applications are open.", "Go to Topics", "/student/topics"],
  ["Apply", "The leader submits one waiting application.", "Go to Apply", "/student/apply"],
  ["My Applications", "See the group’s applications. The leader can withdraw a waiting one.", "Go to My Applications", "/student/applications"],
];

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
      <DashboardInner />
    </Suspense>
  );
}

function DashboardInner() {
  const as = useSearchParams().get("as");
  const [role, setRole] = useState<string>("");
  useEffect(() => {
    api<Me>("/api/auth/me")
      .then((me) => {
        if (me.user) setRole(me.user.role);
      })
      .catch(() => undefined);
  }, [as]);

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

      <div className={`hidden min-h-0 flex-1 gap-3 sm:grid sm:grid-cols-2 ${cards.length >= 8 ? "lg:grid-rows-4" : ""}`}>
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
