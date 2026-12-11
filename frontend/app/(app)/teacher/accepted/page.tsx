"use client";

/** Groups this professor has accepted. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { DownloadButton } from "@/components/DownloadButton";
import { PageCrumb } from "@/components/PageChrome";
import { api } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function TeacherAcceptedPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ applications: Application[] }>("/api/applications/accepted")
      .then((data) => setRows(data.applications))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load accepted groups"));
  }, []);

  return (
    <div className="space-y-4">
      <PageCrumb items={["Accepted Groups"]} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Accepted Groups</h1>
          <p className="mt-1 text-sm text-slate-600">Groups you are supervising this term.</p>
        </div>
        <DownloadButton
          csv={{ path: "/api/applications/accepted/export?format=csv", filename: "accepted-groups.csv" }}
          xlsx={{ path: "/api/applications/accepted/export?format=xlsx", filename: "accepted-groups.xlsx" }}
        />
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ApplicationTable rows={rows} membersHref={(row) => `/teacher/accepted/${row.id}/members`} />
    </div>
  );
}
