"use client";

/** Capstone My Projects layout: title only, supervisor, group, status, members — description is not in the title column. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { statusLabel, type Application } from "@/lib/types";

const REJECTED_REMARK =
  "This topic will not appear for you in the upcoming rounds because the supervisor has rejected you for this topic.";

export default function MyApplicationsPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const me = useSession();
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  async function load() {
    const data = await api<{ applications: Application[] }>("/api/applications/mine");
    setRows(data.applications);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load applications"));
  }, []);

  return (
    <div className="w-full min-w-0">
      <PageCrumb items={["My Applications"]} />
      <h1 className="text-2xl font-semibold">My Applications</h1>
      <p className="mt-1 text-sm text-slate-600">
        Each entry includes the project title and the names of corresponding team members. The leader can withdraw a
        waiting application in the same round. If it is rejected, apply to another topic in this round. The rejected
        topic stays hidden.
      </p>
      {error ? (
        <div className="mt-3">
          <StatusNote tone="err">{error}</StatusNote>
        </div>
      ) : null}
      <div className="mt-4">
        <ScrollTable>
          <table className={tableClass}>
            <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-3">Project Title</th>
                <th className="px-3 py-3">Supervisor</th>
                <th className="px-3 py-3">Project Type</th>
                <th className="px-3 py-3">Group Number</th>
                <th className="px-3 py-3">Group Name</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Members</th>
                <th className="px-3 py-3">Remarks</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="px-3 py-8 text-center text-slate-500" colSpan={9}>
                    You have not yet selected any projects. For assistance with the selection process, please get in
                    touch with the administrative staff.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const canWithdraw =
                    row.status === "pending" && me && row.group.leader.id === me.user.id;
                  return (
                    <tr key={row.id} className="border-t align-top text-slate-700">
                      <td className="whitespace-nowrap px-3 py-3">{row.topic.title}</td>
                      <td className="whitespace-nowrap px-3 py-3">{row.topic.owner.name}</td>
                      <td className="whitespace-nowrap px-3 py-3">Group</td>
                      <td className="whitespace-nowrap px-3 py-3">{row.group.groupNumber || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3">{row.group.name}</td>
                      <td className="whitespace-nowrap px-3 py-3">{statusLabel(row.status)}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <Link className="text-[#0e7490] underline" href={`/student/applications/${row.id}/members`}>
                          View members
                        </Link>
                      </td>
                      <td className="max-w-md px-3 py-3">
                        {row.status === "rejected" ? REJECTED_REMARK : row.topic.remarks?.trim() || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        {canWithdraw ? (
                          <Button
                            variant="secondary"
                            disabled={busyId === row.id}
                            onClick={async () => {
                              setError("");
                              setBusyId(row.id);
                              try {
                                await api(`/api/applications/${row.id}/withdraw`, { method: "POST" });
                                setRows((current) => current.filter((item) => item.id !== row.id));
                              } catch (err) {
                                setError(err instanceof ApiError ? err.message : "Could not withdraw");
                              } finally {
                                setBusyId(null);
                              }
                            }}
                          >
                            {busyId === row.id ? "Withdrawing…" : "Withdraw"}
                          </Button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </ScrollTable>
      </div>
      <p className="mt-3 text-sm text-slate-400">
        Showing {rows.length === 0 ? 0 : 1} to {rows.length} of {rows.length} entries
      </p>
    </div>
  );
}
