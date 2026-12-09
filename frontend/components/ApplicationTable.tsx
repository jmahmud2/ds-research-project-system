"use client";

import { useMemo, useState } from "react";
import { SearchField, ShowingLine, filterBySearch } from "@/components/ListChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { memberLine, statusLabel, type Application } from "@/lib/types";

export function ApplicationTable({
  rows,
  empty = "No data available in table",
  actions,
}: {
  rows: Application[];
  empty?: string;
  actions?: (row: Application) => React.ReactNode;
}) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(
    () =>
      filterBySearch(
        rows,
        search,
        (row) =>
          `${row.group.name} ${row.group.leader.name} ${row.group.course} ${memberLine(row.group)} ${row.topic.title} ${row.topic.owner.name} ${statusLabel(row.status)}`,
      ),
    [rows, search],
  );
  const cols = actions ? 8 : 7;
  return (
    <>
      <SearchField value={search} onChange={setSearch} />
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr>
              <th className="px-3 py-2.5 text-left">Group</th>
              <th className="px-3 py-2.5 text-left">Course</th>
              <th className="px-3 py-2.5 text-left">Members</th>
              <th className="px-3 py-2.5 text-left">Topic</th>
              <th className="px-3 py-2.5 text-left">Supervisor</th>
              <th className="px-3 py-2.5 text-left">Status</th>
              <th className="px-3 py-2.5 text-left">Submitted</th>
              {actions ? <th className="px-3 py-2.5 text-right">Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={cols}>
                  {empty}
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="border-t align-top text-slate-700">
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{row.group.name}</div>
                    <div className="text-xs text-slate-500">Leader {row.group.leader.name}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {row.group.course}
                    <div className="text-xs text-slate-500">{row.group.programme}</div>
                  </td>
                  <td className="max-w-xs px-3 py-2.5 text-sm">{memberLine(row.group)}</td>
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{row.topic.title}</div>
                    <div className="mt-1 max-w-sm text-xs text-slate-500">{row.topic.description}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.topic.owner.name}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{statusLabel(row.status)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-sm">{row.createdAt.slice(0, 10)}</td>
                  {actions ? (
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <div className="flex justify-end gap-2">{actions(row)}</div>
                    </td>
                  ) : null}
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
