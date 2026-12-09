"use client";

/** Staff list of every faculty topic, including topics students cannot see yet. */
import { useEffect, useState } from "react";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { api } from "@/lib/api";
import type { Topic } from "@/lib/types";

export default function StaffTopicsPage() {
  const [rows, setRows] = useState<Topic[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ topics: Topic[] }>("/api/topics")
      .then((data) => setRows(data.topics))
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
          Every topic posted by a professor. Students only see a topic when it is visible and applications are open.
          Group quota is how many groups that professor will take on the topic.
        </p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr>
              <th className="px-3 py-2.5 text-left">Topic</th>
              <th className="px-3 py-2.5 text-left">Professor</th>
              <th className="px-3 py-2.5 text-left">Quota</th>
              <th className="px-3 py-2.5 text-left">Visible</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={4}>
                  No topics yet
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-t align-top text-slate-700">
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{row.title}</div>
                    <div className="mt-1 max-w-xl text-sm text-slate-600">{row.description}</div>
                    {row.remarks ? <div className="mt-1 text-xs text-slate-500">{row.remarks}</div> : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {row.owner.name}
                    <div className="text-xs text-slate-500">{row.owner.department}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {row.acceptedCount} accepted, {row.pendingCount} waiting / {row.groupQuota}
                  </td>
                  <td className="px-3 py-2.5">{row.visibleToStudents ? "Yes" : "No"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
    </div>
  );
}
