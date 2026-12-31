"use client";

/** Application rows. Group Members is a View Members button, matching Capstone accepted groups. Official group numbers are staff-only. */
import { useMemo, useState } from "react";
import { ViewMembersButton } from "@/components/ActionIcons";
import { GroupNumberField } from "@/components/GroupNumberField";
import { SearchField, ShowingLine, filterBySearch } from "@/components/ListChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { memberLine, statusLabel, type Application } from "@/lib/types";

export function ApplicationTable({
  rows,
  empty = "No data available in table",
  actions,
  membersHref,
  selected,
  onSelectedChange,
  showDescription = true,
  onGroupNumberSaved,
}: {
  rows: Application[];
  empty?: string;
  actions?: (row: Application) => React.ReactNode;
  membersHref: (row: Application) => string;
  selected?: number[];
  onSelectedChange?: (ids: number[]) => void;
  showDescription?: boolean;
  /** Staff can override the automatic group number. Omit this on professor screens so the column is hidden. */
  onGroupNumberSaved?: (groupId: number, groupNumber: string | null) => void;
}) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(
    () =>
      filterBySearch(
        rows,
        search,
        (row) =>
          `${row.group.groupNumber ?? ""} ${row.group.name} ${row.group.leader.name} ${row.group.course} ${row.group.programme} ${memberLine(row.group)} ${row.topic.title} ${showDescription ? row.topic.description : ""} ${row.topic.owner.name} ${statusLabel(row.status)}`,
      ),
    [rows, search, showDescription],
  );
  const showActions = Boolean(actions && rows.some((row) => actions(row) != null));
  const selectable = Boolean(onSelectedChange);
  const showGroupNumber = Boolean(onGroupNumberSaved);
  const visibleIds = filtered.map((row) => row.id);
  const allChecked = selectable && visibleIds.length > 0 && visibleIds.every((id) => selected?.includes(id));
  const colCount = (showActions ? 11 : 10) + (selectable ? 1 : 0) - (showDescription ? 0 : 1) - (showGroupNumber ? 0 : 1);
  return (
    <>
      <SearchField value={search} onChange={setSearch} />
      <ScrollTable>
        <table className={`${tableClass} min-w-[80rem] table-fixed`}>
          <thead className={tableHeadClass}>
            <tr>
              {selectable ? (
                <th className="w-10 px-3 py-2.5 text-center">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    onChange={() =>
                      onSelectedChange?.(allChecked ? (selected ?? []).filter((id) => !visibleIds.includes(id)) : [...new Set([...(selected ?? []), ...visibleIds])])
                    }
                  />
                </th>
              ) : null}
              {showGroupNumber ? <th className="w-32 px-3 py-2.5 text-left">Group Number</th> : null}
              <th className="w-40 px-3 py-2.5 text-left">Group Name</th>
              <th className="w-36 px-3 py-2.5 text-left">Group Members</th>
              <th className={`${showDescription ? "w-[26%]" : "min-w-[12rem]"} px-3 py-2.5 text-left`}>Topic Title</th>
              {showDescription ? <th className="w-[26%] px-3 py-2.5 text-left">Description</th> : null}
              <th className="w-24 px-3 py-2.5 text-left">Programme</th>
              <th className="w-24 px-3 py-2.5 text-left">Course</th>
              <th className="w-44 px-3 py-2.5 text-left">Supervisor</th>
              <th className="w-24 px-3 py-2.5 text-left">Status</th>
              <th className="w-28 px-3 py-2.5 text-left">Submitted</th>
              {showActions ? <th className="w-52 px-3 py-2.5 text-right">Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={colCount}>
                  {empty}
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="border-t align-top text-slate-700">
                  {selectable ? (
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={selected?.includes(row.id) ?? false}
                        onChange={(e) =>
                          onSelectedChange?.(
                            e.target.checked
                              ? [...new Set([...(selected ?? []), row.id])]
                              : (selected ?? []).filter((id) => id !== row.id),
                          )
                        }
                      />
                    </td>
                  ) : null}
                  {showGroupNumber ? (
                    <td className="overflow-hidden px-3 py-2.5">
                      <GroupNumberField
                        groupId={row.group.id}
                        value={row.group.groupNumber}
                        onSaved={(groupNumber) => onGroupNumberSaved?.(row.group.id, groupNumber)}
                      />
                    </td>
                  ) : null}
                  <td className="overflow-hidden break-words px-3 py-2.5">{row.group.name}</td>
                  <td className="overflow-hidden px-3 py-2.5">
                    <ViewMembersButton href={membersHref(row)} />
                  </td>
                  <td className="overflow-hidden break-words px-3 py-2.5 font-medium">{row.topic.title}</td>
                  {showDescription ? (
                    <td className="overflow-hidden break-words px-3 py-2.5 text-sm">{row.topic.description || "—"}</td>
                  ) : null}
                  <td className="overflow-hidden px-3 py-2.5">{row.group.programme}</td>
                  <td className="overflow-hidden px-3 py-2.5">{row.group.course}</td>
                  <td className="overflow-hidden break-words px-3 py-2.5">{row.topic.owner.name}</td>
                  <td className="overflow-hidden px-3 py-2.5">{statusLabel(row.status)}</td>
                  <td className="overflow-hidden px-3 py-2.5 text-sm">{row.createdAt.slice(0, 10)}</td>
                  {showActions ? (
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <div className="flex flex-nowrap justify-end gap-2">{actions?.(row)}</div>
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
