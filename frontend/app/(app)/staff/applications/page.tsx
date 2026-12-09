"use client";

/** Staff list of every group application. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { api } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function StaffApplicationsPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ applications: Application[] }>("/api/applications/staff")
      .then((data) => setRows(data.applications))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load applications"));
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">Applications</span>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">Applications</h1>
        <p className="mt-1 text-sm text-slate-600">
          Every group application this term, including waiting, accepted, rejected, and withdrawn.
        </p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ApplicationTable rows={rows} empty="No applications yet" />
    </div>
  );
}
