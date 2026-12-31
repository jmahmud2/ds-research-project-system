"use client";

/** Groups this professor has accepted. Reject undoes an accidental accept. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { StatusNote } from "@/components/FileDropZone";
import { DownloadButton } from "@/components/DownloadButton";
import { PageCrumb } from "@/components/PageChrome";
import { useConfirm } from "@/components/ConfirmModal";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function TeacherAcceptedPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const { confirm, dialog } = useConfirm();

  async function load() {
    const data = await api<{ applications: Application[] }>("/api/applications/accepted");
    setRows(data.applications);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load accepted groups"));
  }, []);

  return (
    <div className="space-y-4">
      <PageCrumb items={["Accepted Groups"]} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Accepted Groups</h1>
          <p className="mt-1 text-sm text-slate-600">
            Groups you are supervising this term. Reject if you accepted a group by mistake. Students are emailed after
            the accept/reject end date.
          </p>
        </div>
        <DownloadButton path="/api/applications/accepted/export" filename="accepted-groups" />
      </div>
      {error ? <StatusNote tone="err">{error}</StatusNote> : null}
      <ApplicationTable
        rows={rows}
        showDescription={false}
        membersHref={(row) => `/teacher/accepted/${row.id}/members`}
        actions={(row) => (
          <Button
            variant="danger"
            className="shrink-0"
            disabled={busyId === row.id}
            onClick={async () => {
              if (
                !(await confirm("Reject this group? You can reaccept it from Rejected Groups.", {
                  title: "Reject this group?",
                  confirmLabel: "Reject",
                  confirmVariant: "danger",
                }))
              )
                return;
              setError("");
              setBusyId(row.id);
              try {
                await api(`/api/applications/${row.id}/reject`, { method: "POST" });
                setRows((current) => current.filter((item) => item.id !== row.id));
              } catch (err) {
                setError(err instanceof ApiError ? err.message : "Could not reject");
              } finally {
                setBusyId(null);
              }
            }}
          >
            {busyId === row.id ? "Saving…" : "Reject"}
          </Button>
        )}
      />
      {dialog}
    </div>
  );
}
