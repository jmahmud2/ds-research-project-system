"use client";

/** Professor Topic Management. Same table chrome as Capstone Project Management; add while topic-entry is open. */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton, EditIconButton } from "@/components/ActionIcons";
import { DownloadButton } from "@/components/DownloadButton";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { SelectVisibleButton } from "@/components/SelectVisibleButton";
import { StatusNote } from "@/components/FileDropZone";
import { QuotaCallout } from "@/components/QuotaCallout";
import { useConfirm } from "@/components/ConfirmModal";
import { Button, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { QuotaBudget } from "@/lib/quotas";
import type { Topic } from "@/lib/types";

type SortKey = "title" | "programme" | "course" | "quota" | "vacancy" | "state";

export default function TeacherTopicsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Topic[]>([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("title");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [selected, setSelected] = useState<number[]>([]);
  const [canAdd, setCanAdd] = useState(false);
  const [budget, setBudget] = useState<QuotaBudget | null>(null);
  const [error, setError] = useState("");
  const { confirm, dialog } = useConfirm();

  async function load() {
    const [topics, window, quota] = await Promise.all([
      api<{ topics: Topic[] }>("/api/topics"),
      api<{ allowed: boolean; reason?: string }>("/api/topics/window").catch(() => ({ allowed: false })),
      api<QuotaBudget>("/api/quotas/me").catch(() => null),
    ]);
    setRows(topics.topics);
    setSelected([]);
    setCanAdd(window.allowed);
    setBudget(quota);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Unable to load topics"));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? rows.filter(
          (row) =>
            row.title.toLowerCase().includes(q) ||
            row.programme.toLowerCase().includes(q) ||
            row.course.toLowerCase().includes(q),
        )
      : [...rows];
    const dir = order === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const values: Record<SortKey, string | number> = {
        title: a.title.toLowerCase(),
        programme: a.programme.toLowerCase(),
        course: a.course.toLowerCase(),
        quota: a.groupQuota,
        vacancy: a.spotsLeft,
        state: a.visibleToStudents ? 1 : 0,
      };
      const other: Record<SortKey, string | number> = {
        title: b.title.toLowerCase(),
        programme: b.programme.toLowerCase(),
        course: b.course.toLowerCase(),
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

  async function removeIds(ids: number[]) {
    for (const id of ids) {
      await api(`/api/topics/${id}`, { method: "DELETE" });
    }
    await load();
  }

  const columns: { key: SortKey; header: string; className: string }[] = [
    { key: "title", header: "Topic Title", className: "min-w-[16rem]" },
    { key: "programme", header: "Programme", className: "whitespace-nowrap" },
    { key: "course", header: "Course", className: "whitespace-nowrap" },
    { key: "quota", header: "Group Quota", className: "whitespace-nowrap text-center" },
    { key: "vacancy", header: "Remaining Vacancy", className: "whitespace-nowrap text-center" },
    { key: "state", header: "State", className: "whitespace-nowrap" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold">Topic Management</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        Add and manage your research project topics. Each topic is for one programme and its locked course. Students
        only see topics for their own programme. New topics can be added while the topic-entry stage is open.
      </p>
      {budget ? (
        <div className="mb-3">
          <QuotaCallout>
            Split your allocated group quota across these topics. Supervision quota: {budget.allocated} allocated ·{" "}
            {budget.used} assigned to topics · {budget.remaining} remaining.
          </QuotaCallout>
        </div>
      ) : (
        <div className="mb-3">
          <QuotaCallout>Split your allocated group quota across these topics.</QuotaCallout>
        </div>
      )}
      {!canAdd ? (
        <div className="mb-3">
          <StatusNote tone="err">Professors can add topics while the topic-entry stage is open.</StatusNote>
        </div>
      ) : null}
      {error ? (
        <div className="mb-3">
          <StatusNote tone="err">{error}</StatusNote>
        </div>
      ) : null}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SelectVisibleButton
          count={filtered.length}
          allChecked={allChecked}
          onToggle={() => {
            if (allChecked) setSelected([]);
            else setSelected(filtered.map((row) => row.id));
          }}
        />
        <Button className="bg-[#22c55e] hover:bg-[#16a34a]" disabled={!canAdd} onClick={() => router.push("/teacher/topics/new")}>
          Add Topic
        </Button>
        <Button
          variant="danger"
          className="bg-[#ef5b5b] hover:bg-[#e04848]"
          onClick={async () => {
            if (selected.length === 0) {
              setError("Select at least one topic.");
              return;
            }
            if (
              !(await confirm(`Delete ${selected.length} topic(s)?`, {
                title: "Delete topics?",
                confirmLabel: "Delete",
                confirmVariant: "danger",
              }))
            )
              return;
            setError("");
            try {
              await removeIds(selected);
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "Could not delete topics");
            }
          }}
        >
          Delete
        </Button>
        <DownloadButton label="Download" path="/api/topics/export" filename="topics" />
      </div>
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
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={() => {
                    if (allChecked) setSelected([]);
                    else setSelected(filtered.map((row) => row.id));
                  }}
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
                <td className="px-3 py-8 text-center text-slate-500" colSpan={8}>
                  No data available in table
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="border-t align-middle text-slate-700">
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selected.includes(row.id)}
                      onChange={() =>
                        setSelected((current) =>
                          current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id],
                        )
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.title}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.programme || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.course || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-center">{row.groupQuota}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-center">{row.spotsLeft}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.visibleToStudents ? "Show" : "Hide"}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="flex justify-end gap-1.5">
                      <EditIconButton href={`/teacher/topics/${row.id}/edit`} />
                      <DeleteIconButton
                        onClick={async () => {
                          if (
                            !(await confirm(`Delete ${row.title}?`, {
                              title: "Delete topic?",
                              confirmLabel: "Delete",
                              confirmVariant: "danger",
                            }))
                          )
                            return;
                          setError("");
                          try {
                            await removeIds([row.id]);
                          } catch (err) {
                            setError(err instanceof ApiError ? err.message : "Could not delete the topic");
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
      <p className="mt-3 text-sm text-slate-400">
        Showing {filtered.length === 0 ? 0 : 1} to {filtered.length} of {filtered.length} entries
      </p>
      {dialog}
    </div>
  );
}
