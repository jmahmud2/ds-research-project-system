"use client";

/** Staff Supervision Quota. Allocated is groups for the current term; archive resets it to 0. */
import { useEffect, useMemo, useState } from "react";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { Button, Input } from "@/components/ui";
import { formatAcademicYear } from "@/lib/academicYear";
import { api } from "@/lib/api";

type TeacherStatus = "active" | "inactive";

type TeacherQuota = {
  teacherId: number;
  eid: string;
  displayName: string;
  status: TeacherStatus;
  allocated: number;
  used: number;
  remaining: number;
  topicCount: number;
  overAllocated: boolean;
  topics?: { title: string; groupQuota: number }[];
};

type QuotaList = { yearLabel: string; teachers: TeacherQuota[] };

export default function SupervisionQuotaPage() {
  const [yearLabel, setYearLabel] = useState("");
  const [rows, setRows] = useState<TeacherQuota[]>([]);
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [draftStatus, setDraftStatus] = useState<Record<number, TeacherStatus>>({});
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<QuotaList>("/api/quotas");
    setYearLabel(data.yearLabel);
    setRows(data.teachers);
    setDraft(Object.fromEntries(data.teachers.map((row) => [row.teacherId, String(row.allocated)])));
    setDraftStatus(Object.fromEntries(data.teachers.map((row) => [row.teacherId, row.status ?? "active"])));
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Unable to load quotas"));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => [row.displayName, row.eid].join(" ").toLowerCase().includes(q));
  }, [rows, search]);

  const dirty = rows.filter(
    (row) =>
      Number(draft[row.teacherId] ?? row.allocated) !== row.allocated ||
      (draftStatus[row.teacherId] ?? row.status) !== row.status,
  );

  async function save(items: TeacherQuota[]) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await api<QuotaList>("/api/quotas", {
        method: "PUT",
        body: JSON.stringify({
          allocations: items.map((row) => ({
            teacherId: row.teacherId,
            allocated: Math.max(0, Math.floor(Number(draft[row.teacherId] ?? row.allocated) || 0)),
            status: draftStatus[row.teacherId] ?? row.status ?? "active",
          })),
        }),
      });
      setYearLabel(data.yearLabel);
      setRows(data.teachers);
      setDraft(Object.fromEntries(data.teachers.map((row) => [row.teacherId, String(row.allocated)])));
      setDraftStatus(Object.fromEntries(data.teachers.map((row) => [row.teacherId, row.status ?? "active"])));
      setMessage("Supervision quotas saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save quotas");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Supervision Quota</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        {yearLabel ? `Current academic year: ${formatAcademicYear(yearLabel)}. ` : ""}
        Allocate how many groups each professor may supervise this term. After you end the session for the semester,
        allocated quota is reset to 0 and you must allocate again before the next term’s first round. Set Status to
        Inactive if a professor is not taking part; their topics are hidden from students. Round 1 cannot start until
        every active professor has a group quota of at least 1.
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button disabled={busy || dirty.length === 0} onClick={() => void save(dirty)}>
          Save changes
        </Button>
        <Button variant="secondary" disabled={busy || filtered.length === 0} onClick={() => void save(filtered)}>
          Save listed professors
        </Button>
      </div>
      {message ? <p className="mb-3 text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}
      <div className="mb-3 flex justify-end">
        <label className="flex min-w-0 w-full items-center gap-2 text-sm sm:w-auto">
          Search:
          <Input value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 sm:w-56" />
        </label>
      </div>
      <ScrollTable>
        <table className={tableClass}>
          <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">Professor</th>
              <th className="whitespace-nowrap px-3 py-3">EID</th>
              <th className="whitespace-nowrap px-3 py-3 text-center">Status</th>
              <th className="whitespace-nowrap px-3 py-3 text-center">Allocated groups</th>
              <th className="whitespace-nowrap px-3 py-3 text-center">Used on topics</th>
              <th className="whitespace-nowrap px-3 py-3 text-center">Remaining</th>
              <th className="whitespace-nowrap px-3 py-3 text-center">Topics</th>
              <th className="px-3 py-3">Topic-wise allocation</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={8}>
                  No professors found
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const allocated = Math.max(0, Math.floor(Number(draft[row.teacherId] ?? row.allocated) || 0));
                const remaining = allocated - row.used;
                return (
                  <tr key={row.teacherId} className="border-t align-middle text-slate-700">
                    <td className="px-3 py-2.5">{row.displayName}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">{row.eid}</td>
                    <td className="px-3 py-2.5 text-center">
                      <select
                        className="rounded-md border border-slate-300 bg-white px-2 py-2 text-sm outline-none focus:border-[#0e7490]"
                        value={draftStatus[row.teacherId] ?? row.status ?? "active"}
                        onChange={(e) =>
                          setDraftStatus({ ...draftStatus, [row.teacherId]: e.target.value as TeacherStatus })
                        }
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Input
                        type="number"
                        min={0}
                        disabled={(draftStatus[row.teacherId] ?? row.status) === "inactive"}
                        className="mx-auto w-24 text-center"
                        value={draft[row.teacherId] ?? String(row.allocated)}
                        onChange={(e) => setDraft({ ...draft, [row.teacherId]: e.target.value })}
                      />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">{row.used}</td>
                    <td
                      className={`whitespace-nowrap px-3 py-2.5 text-center ${
                        remaining < 0 ? "font-medium text-red-600" : ""
                      }`}
                    >
                      {remaining}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">{row.topicCount}</td>
                    <td className="px-3 py-2.5">
                      {(row.topics ?? []).length === 0 ? (
                        "—"
                      ) : (
                        <ul className="list-disc space-y-1 pl-5">
                          {(row.topics ?? []).map((topic) => (
                            <li key={topic.title}>
                              {topic.title}: {topic.groupQuota}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </ScrollTable>
      <p className="mt-3 text-sm text-slate-400">
        Showing {filtered.length === 0 ? 0 : 1} to {filtered.length} of {filtered.length} entries
      </p>
    </div>
  );
}
