"use client";

import { useMemo, useState } from "react";
import { SearchField, ShowingLine, filterBySearch } from "@/components/ListChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { Button } from "@/components/ui";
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
  const filtered = useMemo(
    () => filterBySearch(rows, search, (row) => `${row.title} ${row.description} ${row.owner.name}`),
    [rows, search],
  );
  return (
    <>
      <SearchField value={search} onChange={setSearch} />
      <ScrollTable>
        <table className={tableClass}>
          <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3 text-left">Topic Title</th>
              <th className="whitespace-nowrap px-3 py-3 text-left">Professor</th>
              <th className="whitespace-nowrap px-3 py-3 text-center">Remaining Vacancy</th>
              <th className="px-3 py-3 text-right">Actions</th>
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
                <tr key={row.id} className="border-t text-slate-700">
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{row.title}</div>
                    <div className="mt-1 max-w-xl text-sm text-slate-600">{row.description}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {row.owner.name}
                    {row.owner.department ? <div className="text-xs text-slate-500">{row.owner.department}</div> : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-center">{row.spotsLeft}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end">
                      <Button className="px-3 py-1.5" disabled={disabled || row.spotsLeft < 1} onClick={() => onAction(row)}>
                        {actionLabel}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
      <ShowingLine count={filtered.length} />
    </>
  );
}
