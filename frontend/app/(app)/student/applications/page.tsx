"use client";

/** Applications for the signed-in student’s group. The leader can withdraw a waiting one. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { PageCrumb } from "@/components/PageChrome";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Me } from "@/lib/session";
import type { Application } from "@/lib/types";

export default function MyApplicationsPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const [session, data] = await Promise.all([
      api<Me>("/api/auth/me"),
      api<{ applications: Application[] }>("/api/applications/mine"),
    ]);
    setMe(session);
    setRows(data.applications);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load applications"));
  }, []);

  return (
    <div className="space-y-4">
      <PageCrumb items={["My Applications"]} />
      <div>
        <h1 className="text-2xl font-semibold">My Applications</h1>
        <p className="mt-1 text-sm text-slate-600">
          Your group’s applications. The leader can withdraw a waiting application and then apply to another topic.
        </p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ApplicationTable
        rows={rows}
        membersHref={(row) => `/student/applications/${row.id}/members`}
        actions={(row) =>
          row.status === "pending" && me && row.group.leader.id === me.user.id ? (
            <Button
              variant="secondary"
              onClick={async () => {
                setError("");
                try {
                  await api(`/api/applications/${row.id}/withdraw`, { method: "POST" });
                  await load();
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : "Could not withdraw");
                }
              }}
            >
              Withdraw Application
            </Button>
          ) : null
        }
      />
    </div>
  );
}
