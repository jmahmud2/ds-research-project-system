"use client";

/** Applications this professor rejected. That topic stays hidden; the group may apply to another topic in this round. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { useConfirm } from "@/components/ConfirmModal";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function TeacherRejectedPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const { confirm, dialog } = useConfirm();

  async function load() {
    const data = await api<{ applications: Application[] }>("/api/applications/rejected");
    setRows(data.applications);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load rejected applications"));
  }, []);

  return (
    <div className="space-y-4">
      <PageCrumb items={["Rejected Groups"]} />
      <h1 className="text-2xl font-semibold">Rejected Groups</h1>
      <p className="text-sm text-slate-600">
        Applications you did not accept. Reaccept if you rejected a group by mistake. Those groups may also apply to
        another topic.
      </p>
      {error ? <StatusNote tone="err">{error}</StatusNote> : null}
      <ApplicationTable
        rows={rows}
        showDescription={false}
        membersHref={(row) => `/teacher/rejected/${row.id}/members`}
        actions={(row) => (
          <Button
            className="shrink-0"
            disabled={busyId === row.id}
            onClick={async () => {
              if (
                !(await confirm("Accept this group? It uses one place in that topic’s quota.", {
                  title: "Accept this group?",
                  confirmLabel: "Accept",
                }))
              )
                return;
              setError("");
              setBusyId(row.id);
              try {
                await api(`/api/applications/${row.id}/reaccept`, { method: "POST" });
                setRows((current) => current.filter((item) => item.id !== row.id));
              } catch (err) {
                setError(err instanceof ApiError ? err.message : "Could not reaccept");
              } finally {
                setBusyId(null);
              }
            }}
          >
            {busyId === row.id ? "Saving…" : "Reaccept"}
          </Button>
        )}
      />
      {dialog}
    </div>
  );
}
