"use client";

/** Student topic catalogue: title, supervisor, remaining vacancy, Select. Group size is set on My Group, not here. */
import { useMemo, useState } from "react";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { Button, Input } from "@/components/ui";
import type { Topic } from "@/lib/types";

export function StudentTopicTable({
  rows,
  actionLabel,
  onAction,
  disabled,
}: {
  rows: Topic[];
  actionLabel: string;
  onAction: (topic: Topic) => void;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      [row.title, row.description, row.owner.name, row.remarks ?? ""].join(" ").toLowerCase().includes(q),
    );
  }, [rows, search]);
  return (
    <>
      <div className="mb-3 mt-4 flex justify-end">
        <label className="flex min-w-0 w-full items-center gap-2 text-sm sm:w-auto">
          Search:
          <Input value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 sm:w-56" />
        </label>
      </div>
      <ScrollTable>
        <table className={tableClass}>
          <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr className="align-middle">
              <th className="px-3 py-3 text-left">Project Title</th>
              <th className="px-3 py-3 text-center">Supervisor</th>
              <th className="px-3 py-3 text-center">Remaining Vacancy</th>
              <th className="px-3 py-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={4}>
                  No data available in table
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="border-t align-middle text-slate-700">
                  <td className="whitespace-nowrap px-3 py-3 text-left font-medium">{row.title}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-center">{row.owner.name}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-center">{row.spotsLeft}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-center">
                    <Button className="px-3 py-1.5" disabled={disabled} onClick={() => onAction(row)}>
                      {actionLabel}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
    </>
  );
}
