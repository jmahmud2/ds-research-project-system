"use client";

/** One archive per academic year and term. The snapshot is created from Windows. */
import { useEffect, useState } from "react";
import { DeleteIconButton, ViewIconButton } from "@/components/ActionIcons";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { api, ApiError } from "@/lib/api";

type Archive = {
  id: number;
  label: string;
  academicYear: string;
  termLabel: string;
  createdAt: string;
  recordCount: number;
};

export default function ArchivesPage() {
  const [rows, setRows] = useState<Archive[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ archives: Archive[] }>("/api/archives");
    setRows(data.archives);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load archives"));
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">Archives</span>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">Archives</h1>
        <p className="mt-1 text-sm text-slate-600">
          Each academic year and term has one archive of the groups that were accepted. Create it from Windows after
          both windows are closed.
        </p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr>
              <th className="px-3 py-2.5 text-left">Year</th>
              <th className="px-3 py-2.5 text-left">Term</th>
              <th className="px-3 py-2.5 text-left">Groups</th>
              <th className="px-3 py-2.5 text-left">Archived</th>
              <th className="px-3 py-2.5 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={5}>
                  No archives yet
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-t text-slate-700">
                  <td className="px-3 py-2.5">{row.academicYear}</td>
                  <td className="px-3 py-2.5">{row.termLabel}</td>
                  <td className="px-3 py-2.5">{row.recordCount}</td>
                  <td className="px-3 py-2.5">{row.createdAt.slice(0, 10)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1.5">
                      <ViewIconButton href={`/staff/archives/${row.id}`} />
                      <DeleteIconButton
                        onClick={async () => {
                          if (!confirm(`Delete the archive for ${row.label}?`)) return;
                          try {
                            await api(`/api/archives/${row.id}`, { method: "DELETE" });
                            await load();
                          } catch (err) {
                            setError(err instanceof ApiError ? err.message : "Could not delete");
                          }
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
    </div>
  );
}
