"use client";

/** Home after login. Cards follow the signed-in role. */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Me } from "@/lib/session";

const STAFF = [
  ["User Management", "Add staff, professors, and students. Students need a programme and a course (DSC6002 or DSC6022).", "Go to User Management", "/staff/users"],
  ["Participating Departments", "Departments professors can belong to.", "Go to Participating Departments", "/staff/departments"],
  ["Programme Management", "Master’s programme names. This system starts with MSDS and MSAIFS.", "Go to Programme Management", "/staff/programmes"],
  ["Course Management", "Course codes. This system starts with DSC6002 and DSC6022.", "Go to Course Management", "/staff/courses"],
  ["Windows", "Set the academic year and term. Open topic collection, open applications, then archive the term.", "Go to Windows", "/staff/windows"],
  ["Topics", "Every faculty topic, including topics students cannot see yet.", "Go to Topics", "/staff/topics"],
  ["Applications", "Every group application this term.", "Go to Applications", "/staff/applications"],
  ["Accepted groups", "Groups a supervisor accepted, and a place to record a leftover placement.", "Go to Accepted groups", "/staff/accepted"],
  ["Archives", "Accepted groups stored for each academic year and term.", "Go to Archives", "/staff/archives"],
  ["User Manual Management", "Upload, preview, or replace the Staff, Professor, and Student PDF manuals.", "Go to User Manual Management", "/staff/manuals"],
  ["Email Templates", "Edit the subject and body of the stock emails.", "Go to Email Templates", "/staff/templates"],
  ["Email Log", "See what was sent, then resend or download the log.", "Go to Email Log", "/staff/logs"],
];

const TEACHER = [
  ["My topics", "Post topics while topic collection is open, and choose which ones students can see.", "Go to My topics", "/teacher/topics"],
  ["Inbox", "Accept or reject group applications.", "Go to Inbox", "/teacher/inbox"],
  ["Accepted", "Groups you are supervising.", "Go to Accepted", "/teacher/accepted"],
  ["Rejected", "Applications you did not accept.", "Go to Rejected", "/teacher/rejected"],
];

const STUDENT = [
  ["My group", "The leader creates the group by listing member EIDs. DSC6002 is exactly 5. DSC6022 is 4 or 5.", "Go to My group", "/student/group"],
  ["Topics", "Faculty topics you can apply to while applications are open.", "Go to Topics", "/student/topics"],
  ["Apply", "The leader submits one waiting application.", "Go to Apply", "/student/apply"],
  ["My applications", "See the group’s applications. The leader can withdraw a waiting one.", "Go to My applications", "/student/applications"],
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
      <p className="mb-1 text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]"> {title}</span>
      </p>
      <h1 className="mb-3 text-xl font-semibold lg:text-2xl">{title}</h1>
      <div className="grid gap-3 md:grid-cols-2">
        {cards.map(([heading, body, action, href]) => (
          <section key={href} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="font-semibold">{heading}</h2>
            <p className="mt-1 text-sm text-slate-600">{body}</p>
            <Link href={href} className="mt-3 inline-block text-sm font-medium text-[#0e7490]">
              {action}
            </Link>
          </section>
        ))}
      </div>
    </div>
  );
}
