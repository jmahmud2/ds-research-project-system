"use client";

/** Waiting group applications for this professor's topics. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { PageCrumb } from "@/components/PageChrome";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function InboxPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");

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
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ApplicationTable
        rows={rows}
        membersHref={(row) => `/teacher/applications/${row.id}/members`}
        actions={(row) => (
          <>
            <Button
              className="shrink-0"
              onClick={async () => {
                setError("");
                try {
                  await api(`/api/applications/${row.id}/accept`, { method: "POST" });
                  setRows((current) => current.filter((item) => item.id !== row.id));
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : "Could not accept");
                }
              }}
            >
              Accept
            </Button>
            <Button
              variant="danger"
              className="shrink-0"
              onClick={async () => {
                setError("");
                try {
                  await api(`/api/applications/${row.id}/reject`, { method: "POST" });
                  setRows((current) => current.filter((item) => item.id !== row.id));
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : "Could not reject");
                }
              }}
            >
              Reject
            </Button>
          </>
        )}
      />
    </div>
  );
}
