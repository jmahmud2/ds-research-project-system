"use client";

/** Visible faculty topics. Shown while applications are open. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Topic } from "@/lib/types";

export default function StudentTopicsPage() {
  const [rows, setRows] = useState<Topic[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ topics: Topic[]; applicationsOpen?: boolean }>("/api/topics")
      .then((data) => {
        setRows(data.topics);
        setOpen(Boolean(data.applicationsOpen));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load topics"));
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">Topics</span>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">Topics</h1>
        <p className="mt-1 text-sm text-slate-600">
          {open
            ? "Faculty topics you can apply to. Your group leader submits one waiting application."
            : "Applications are closed, so topics are hidden. You can still open My applications."}
        </p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {open && rows.length === 0 ? <p className="text-sm text-slate-500">No visible topics yet.</p> : null}
      <div className="grid gap-3">
        {rows.map((row) => (
          <article key={row.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">{row.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{row.description}</p>
            {row.remarks ? <p className="mt-1 text-xs text-slate-500">{row.remarks}</p> : null}
            <p className="mt-2 text-sm text-slate-700">
              {row.owner.name}
              {row.owner.department ? ` · ${row.owner.department}` : ""} · {row.spotsLeft} place
              {row.spotsLeft === 1 ? "" : "s"} left
            </p>
            <Link href={`/student/apply?topic=${row.id}`} className="mt-3 inline-block text-sm font-medium text-[#0e7490]">
              Apply
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
