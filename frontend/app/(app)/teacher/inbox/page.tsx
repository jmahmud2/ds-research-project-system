"use client";

/** Waiting group applications for this professor's topics. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { useConfirm } from "@/components/ConfirmModal";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function InboxPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const { confirm, dialog } = useConfirm();

  async function load() {
    const data = await api<{ applications: Application[] }>("/api/applications/inbox");
    setRows(data.applications);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load inbox"));
  }, []);

  return (
    <div className="space-y-4">
      <PageCrumb items={["Select Groups"]} />
      <div>
        <h1 className="text-2xl font-semibold">Select Groups</h1>
        <p className="mt-1 text-sm text-slate-600">
          Groups waiting for a decision on your topics. Accepting a group uses one place in that topic’s quota and
          withdraws their other waiting applications. Students are emailed the outcome after this stage’s end date.
        </p>
      </div>
      {error ? <StatusNote tone="err">{error}</StatusNote> : null}
      <ApplicationTable
        rows={rows}
        showDescription={false}
        membersHref={(row) => `/teacher/applications/${row.id}/members`}
        actions={(row) => (
          <>
            <Button
              className="shrink-0"
              disabled={busyId === row.id}
              onClick={async () => {
                const ok = await confirm(
                  "Accept this group? It uses one place in that topic’s quota and withdraws their other waiting applications.",
                  { title: "Accept this group?", confirmLabel: "Accept" },
                );
                if (!ok) return;
                setError("");
                setBusyId(row.id);
                try {
                  await api(`/api/applications/${row.id}/accept`, { method: "POST" });
                  setRows((current) => current.filter((item) => item.id !== row.id));
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : "Could not accept");
                } finally {
                  setBusyId(null);
                }
              }}
            >
              {busyId === row.id ? "Saving…" : "Accept"}
            </Button>
            <Button
              variant="danger"
              className="shrink-0"
              disabled={busyId === row.id}
              onClick={async () => {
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
          </>
        )}
      />
      {dialog}
    </div>
  );
}
