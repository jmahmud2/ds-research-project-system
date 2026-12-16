"use client";

/** Applications this professor rejected. That topic stays hidden; the group waits for the next round. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { PageCrumb } from "@/components/PageChrome";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function TeacherRejectedPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");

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
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ApplicationTable
        rows={rows}
        membersHref={(row) => `/teacher/rejected/${row.id}/members`}
        actions={(row) => (
          <Button
            className="shrink-0"
            onClick={async () => {
              if (!confirm("Accept this group? It uses one place in that topic’s quota.")) return;
              setError("");
              try {
                await api(`/api/applications/${row.id}/reaccept`, { method: "POST" });
                setRows((current) => current.filter((item) => item.id !== row.id));
              } catch (err) {
                setError(err instanceof ApiError ? err.message : "Could not reaccept");
              }
            }}
          >
            Reaccept
          </Button>
        )}
      />
    </div>
  );
}
