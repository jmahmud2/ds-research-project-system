"use client";

/** Applications this professor rejected. The group leader may apply to another topic. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { api } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function TeacherRejectedPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ applications: Application[] }>("/api/applications/rejected")
      .then((data) => setRows(data.applications))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load rejected applications"));
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">Rejected</span>
      </p>
      <h1 className="text-2xl font-semibold">Rejected</h1>
      <p className="text-sm text-slate-600">Applications you did not accept. Those groups may apply to another topic.</p>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ApplicationTable rows={rows} empty="No rejected applications" />
    </div>
  );
}
