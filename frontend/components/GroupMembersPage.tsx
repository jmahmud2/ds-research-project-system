"use client";

/** Group members drill-down. Staff can set the official number; professors never see it; students can see a saved number. */

import { useEffect, useState } from "react";
import { GroupNumberField } from "@/components/GroupNumberField";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { api } from "@/lib/api";
import type { Application } from "@/lib/types";

export function GroupMembersPage({
  id,
  backHref,
  backLabel,
  canEditGroupNumber = false,
  showGroupNumber = false,
}: {
  id: string;
  backHref: string;
  backLabel: string;
  /** Staff can type the official number. Professors never see this field. */
  canEditGroupNumber?: boolean;
  /** Students may see the saved number. Staff use canEditGroupNumber instead. */
  showGroupNumber?: boolean;
}) {
  const [app, setApp] = useState<Application | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    api<{ application: Application }>(`/api/applications/${id}`)
      .then((data) => setApp(data.application))
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load group"));
  }, [id]);

  const members = app
    ? [...app.group.members].sort((a, b) => Number(b.id === app.group.leader.id) - Number(a.id === app.group.leader.id))
    : [];
  const groupNumberVisible = canEditGroupNumber || showGroupNumber;

  return (
    <div className="max-w-6xl">
      <PageCrumb items={[{ href: backHref, label: backLabel }, "Group Members"]} />
      <h1 className="text-2xl font-semibold">Group Members</h1>
      {app ? (
        <dl className="mt-4 space-y-4 rounded-lg border border-slate-200 bg-white p-5 text-base text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
          {groupNumberVisible ? (
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Group number</dt>
            <dd className="mt-1 text-lg font-semibold leading-snug">
              {canEditGroupNumber ? (
                <GroupNumberField
                  groupId={app.group.id}
                  value={app.group.groupNumber}
                  onSaved={(groupNumber) =>
                    setApp((current) =>
                      current ? { ...current, group: { ...current.group, groupNumber } } : current,
                    )
                  }
                />
              ) : (
                app.group.groupNumber || "—"
              )}
            </dd>
          </div>
          ) : null}
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Group name</dt>
            <dd className="mt-1 text-lg font-semibold leading-snug">{app.group.name}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Programme</dt>
            <dd className="mt-1 text-lg font-medium">{app.group.programme}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Course</dt>
            <dd className="mt-1 text-lg font-medium">{app.group.course}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Topic title</dt>
            <dd className="mt-1 text-lg font-semibold leading-snug">{app.topic.title}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Description</dt>
            <dd className="mt-1 whitespace-pre-wrap leading-relaxed">{app.topic.description?.trim() || "—"}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Supervisor</dt>
            <dd className="mt-1 text-lg font-medium">{app.topic.owner.name}</dd>
          </div>
        </dl>
      ) : null}
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4">
        <ScrollTable>
          <table className={tableClass}>
            <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-3">Name</th>
                <th className="px-3 py-3">Student EID</th>
                <th className="px-3 py-3">Student ID</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Role</th>
              </tr>
            </thead>
            <tbody>
              {!app || members.length === 0 ? (
                <tr>
                  <td className="px-3 py-8 text-center text-slate-500" colSpan={5}>
                    {app ? "No members found" : "Loading…"}
                  </td>
                </tr>
              ) : (
                members.map((member) => (
                  <tr key={member.eid} className="border-t text-slate-700">
                    <td className="break-words px-3 py-3">{member.name}</td>
                    <td className="break-words px-3 py-3">{member.eid}</td>
                    <td className="break-words px-3 py-3">{member.studentId ?? ""}</td>
                    <td className="break-words px-3 py-3">{member.email ?? ""}</td>
                    <td className="px-3 py-3">{member.id === app.group.leader.id ? "Leader" : "Member"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollTable>
      </div>
      {members[0] ? (
        <p className="mt-3 text-sm text-slate-500">Leader is listed first: {members[0].name}</p>
      ) : null}
    </div>
  );
}