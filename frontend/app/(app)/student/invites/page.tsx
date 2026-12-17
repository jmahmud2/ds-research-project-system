"use client";

/** Pending group invitations. Accept or decline like Capstone Invitations. */
import { useEffect, useState } from "react";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";

type Invite = {
  id: number;
  groupName: string;
  course: string;
  invitedBy: string;
};

export default function InvitesPage() {
  const [rows, setRows] = useState<Invite[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  async function load() {
    try {
      setError("");
      const data = await api<{ invites: Invite[] }>("/api/groups/invites");
      setRows(data.invites);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Unable to load invitations");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="w-full min-w-0">
      <PageCrumb items={["Invitations"]} />
      <h1 className="text-2xl font-semibold">Invitations</h1>
      <p className="mt-1 text-sm text-slate-600">Accept or decline group invitations from other students.</p>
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
                <th className="px-3 py-3">Group name</th>
                <th className="px-3 py-3">Course</th>
                <th className="px-3 py-3">Invited by</th>
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="px-3 py-8 text-center text-slate-500" colSpan={4}>
                    No pending invitations
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="border-t align-top text-slate-700">
                    <td className="px-3 py-3">{row.groupName}</td>
                    <td className="whitespace-nowrap px-3 py-3">{row.course}</td>
                    <td className="whitespace-nowrap px-3 py-3">{row.invitedBy}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="flex flex-nowrap gap-2">
                        <Button
                          disabled={busy === row.id}
                          onClick={async () => {
                            setBusy(row.id);
                            try {
                              await api(`/api/groups/invites/${row.id}/accept`, { method: "POST" });
                              setRows((current) => current.filter((item) => item.id !== row.id));
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Could not accept");
                            } finally {
                              setBusy(null);
                            }
                          }}
                        >
                          {busy === row.id ? "Saving…" : "Accept"}
                        </Button>
                        <Button
                          variant="danger"
                          disabled={busy === row.id}
                          onClick={async () => {
                            setBusy(row.id);
                            try {
                              await api(`/api/groups/invites/${row.id}/decline`, { method: "POST" });
                              setRows((current) => current.filter((item) => item.id !== row.id));
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Could not decline");
                            } finally {
                              setBusy(null);
                            }
                          }}
                        >
                          {busy === row.id ? "Saving…" : "Decline"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollTable>
      </div>
    </div>
  );
}
