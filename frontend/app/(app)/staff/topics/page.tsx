"use client";

/** Staff Topic Management. Same chrome as Capstone Project Management: add, batch upload, show/hide, sortable table. */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton, EditIconButton } from "@/components/ActionIcons";
import { DownloadButton } from "@/components/DownloadButton";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { SelectVisibleButton } from "@/components/SelectVisibleButton";
import { useConfirm } from "@/components/ConfirmModal";
import { Button, Input } from "@/components/ui";
import { formatAcademicYear } from "@/lib/academicYear";
import { api } from "@/lib/api";
import type { Topic } from "@/lib/types";

type SortKey = "title" | "programme" | "course" | "supervisor" | "quota" | "vacancy" | "state";

export default function StaffTopicsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Topic[]>([]);
  const [termLabel, setTermLabel] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("title");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [message, setMessage] = useState("");
  const { confirm, dialog } = useConfirm();

  async function load() {
    const data = await api<{ topics: Topic[] }>("/api/topics");
    setRows(data.topics);
    setSelected([]);
  }

  useEffect(() => {
    void load();
    api<{ academicYear: string; termLabel: string; yearReady: boolean }>("/api/settings/windows")
      .then((windows) =>
        setTermLabel(windows.yearReady ? `${formatAcademicYear(windows.academicYear)} ${windows.termLabel}` : ""),
      )
      .catch(() => setTermLabel(""));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? rows.filter(
          (row) =>
            row.title.toLowerCase().includes(q) ||
            row.programme.toLowerCase().includes(q) ||
            row.course.toLowerCase().includes(q) ||
            row.owner.name.toLowerCase().includes(q) ||
            row.owner.eid.toLowerCase().includes(q),
        )
      : [...rows];
    const dir = order === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const values: Record<SortKey, string | number> = {
        title: a.title.toLowerCase(),
        programme: a.programme.toLowerCase(),
        course: a.course.toLowerCase(),
        supervisor: a.owner.name.toLowerCase(),
        quota: a.groupQuota,
        vacancy: a.spotsLeft,
        state: a.visibleToStudents ? 1 : 0,
      };
      const other: Record<SortKey, string | number> = {
        title: b.title.toLowerCase(),
        programme: b.programme.toLowerCase(),
        course: b.course.toLowerCase(),
        supervisor: b.owner.name.toLowerCase(),
        quota: b.groupQuota,
        vacancy: b.spotsLeft,
        state: b.visibleToStudents ? 1 : 0,
      };
      if (values[sortBy] < other[sortBy]) return -1 * dir;
      if (values[sortBy] > other[sortBy]) return 1 * dir;
      return 0;
    });
    return list;
  }, [rows, search, sortBy, order]);

  const allChecked = filtered.length > 0 && filtered.every((row) => selected.includes(row.id));

  function toggleSort(key: SortKey) {
    if (sortBy === key) setOrder(order === "asc" ? "desc" : "asc");
    else {
      setSortBy(key);
      setOrder("asc");
    }
  }

  async function withSelected(action: (ids: number[]) => Promise<void>) {
    if (selected.length === 0) {
      setMessage("Select at least one topic.");
      return;
    }
    setMessage("");
    await action(selected);
    await load();
  }

  const columns: { key: SortKey; header: string; className: string }[] = [
    { key: "title", header: "Topic Title", className: "min-w-[16rem]" },
    { key: "programme", header: "Programme", className: "whitespace-nowrap" },
    { key: "course", header: "Course", className: "whitespace-nowrap" },
    { key: "supervisor", header: "Supervisor", className: "whitespace-nowrap" },
    { key: "quota", header: "Group Quota", className: "whitespace-nowrap text-center" },
    { key: "vacancy", header: "Remaining Vacancy", className: "whitespace-nowrap text-center" },
    { key: "state", header: "State", className: "whitespace-nowrap" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold">Topic Management</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        {termLabel ? `Current academic year: ${termLabel}. ` : ""}
        On this page, you can determine which topics are visible to students. Each topic is for one programme and
        its locked course. Students only see topics for their own programme. Staff can add or upload topics at any
        time, even when the topic-entry stage is closed. Adding a topic does not remove existing ones; they belong to
        the current term only.
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SelectVisibleButton
          count={filtered.length}
          allChecked={allChecked}
          onToggle={() => {
            if (allChecked) setSelected([]);
            else setSelected(filtered.map((row) => row.id));
          }}
        />
        <Button className="bg-[#22c55e] hover:bg-[#16a34a]" onClick={() => router.push("/staff/topics/new")}>
          Add Topic
        </Button>
        <Button onClick={() => router.push("/staff/topics/upload")}>Batch upload topics</Button>
        <Button
          onClick={() =>
            withSelected(async (ids) => {
              await api("/api/topics/visibility", { method: "POST", body: JSON.stringify({ ids, visible: true }) });
            })
          }
        >
          Show Topics
        </Button>
        <Button
          onClick={() =>
            withSelected(async (ids) => {
              await api("/api/topics/visibility", { method: "POST", body: JSON.stringify({ ids, visible: false }) });
            })
          }
        >
          Hide Topics
        </Button>
        <Button
          variant="danger"
          className="bg-[#ef5b5b] hover:bg-[#e04848]"
          onClick={() =>
            withSelected(async (ids) => {
              if (
                !(await confirm(`Delete ${ids.length} topic(s)?`, {
                  title: "Delete topics?",
                  confirmLabel: "Delete",
                  confirmVariant: "danger",
                }))
              )
                return;
              await api("/api/topics/delete", { method: "POST", body: JSON.stringify({ ids }) });
            })
          }
        >
          Delete Topics
        </Button>
        <DownloadButton label="Download" path="/api/topics/export" filename="topics" />
      </div>
      {message ? <p className="mb-3 text-sm text-emerald-700">{message}</p> : null}

      <div className="mb-3 flex justify-end">
        <label className="flex items-center gap-2 text-sm">
          Search:
          <Input value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 sm:w-56" />
        </label>
      </div>

      <ScrollTable>
        <table className={tableClass}>
          <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr className="align-middle">
              <th className="w-10 px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={(e) => setSelected(e.target.checked ? filtered.map((row) => row.id) : [])}
                />
              </th>
              {columns.map((col) => (
                <th key={col.key} className={`px-3 py-3 ${col.className}`}>
                  <button type="button" className="uppercase" onClick={() => toggleSort(col.key)}>
                    {col.header}
                    {sortBy === col.key ? (order === "desc" ? " ↓" : " ↑") : ""}
                  </button>
                </th>
              ))}
              <th className="whitespace-nowrap px-3 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={9}>
                  No data available in table
                </td>
              </tr>
            ) : (
              filtered.map((topic) => (
                <tr key={topic.id} className="border-t align-middle text-slate-700">
                  <td className="px-3 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={selected.includes(topic.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked ? [...selected, topic.id] : selected.filter((id) => id !== topic.id),
                        )
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{topic.title}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{topic.programme || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{topic.course || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{topic.owner.name}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-center">{topic.groupQuota}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-center">{topic.spotsLeft}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{topic.visibleToStudents ? "Show" : "Hide"}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="flex justify-end gap-1.5">
                      <EditIconButton href={`/staff/topics/${topic.id}/edit`} />
                      <DeleteIconButton
                        onClick={async () => {
                          if (
                            !(await confirm(`Delete ${topic.title}?`, {
                              title: "Delete topic?",
                              confirmLabel: "Delete",
                              confirmVariant: "danger",
                            }))
                          )
                            return;
                          await api(`/api/topics/${topic.id}`, { method: "DELETE" });
                          await load();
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
      <p className="mt-3 text-sm text-slate-400">
        Showing {filtered.length === 0 ? 0 : 1} to {filtered.length} of {filtered.length} entries
      </p>
      <p className="mt-10 text-xs text-slate-400">COPYRIGHT © 2026 DS Research Project System , All rights Reserved</p>
      {dialog}
    </div>
  );
}
