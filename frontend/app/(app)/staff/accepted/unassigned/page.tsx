"use client";

/** Students with no accepted group, matching Capstone View Unassigned Students. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { Button, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { personDisplayName } from "@/lib/names";

type Student = {
  id: number;
  eid: string;
  firstName: string;
  lastName: string;
  studentId: string | null;
  programme: string | null;
  course: string | null;
};

type SortKey = "lastName" | "eid" | "studentId" | "programme" | "course";

export default function UnassignedStudentsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("lastName");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ students: Student[] }>("/api/applications/unassigned");
    setRows(data.students);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load unassigned students"));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? rows.filter((row) =>
          [row.firstName, row.lastName, row.eid, row.studentId, row.programme, row.course].join(" ").toLowerCase().includes(q),
        )
      : [...rows];
    const dir = order === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const left = String(a[sortBy] ?? "").toLowerCase();
      const right = String(b[sortBy] ?? "").toLowerCase();
      if (left < right) return -1 * dir;
      if (left > right) return 1 * dir;
      return 0;
    });
    return list;
  }, [rows, search, sortBy, order]);

  function toggleSort(key: SortKey) {
    if (sortBy === key) setOrder(order === "asc" ? "desc" : "asc");
    else {
      setSortBy(key);
      setOrder("asc");
    }
  }

  const columns: { key: SortKey; header: string }[] = [
    { key: "lastName", header: "Name" },
    { key: "eid", header: "EID" },
    { key: "studentId", header: "Student ID" },
    { key: "programme", header: "Programme" },
    { key: "course", header: "Course" },
  ];

  return (
    <div className="max-w-6xl">
      <PageCrumb
        items={[
          { href: "/staff/accepted", label: "Accepted Groups" },
          "View Unassigned Students",
        ]}
      />
      <h1 className="text-2xl font-semibold">Students Awaiting Project Assignment</h1>
      <p className="mt-1 text-sm text-slate-600">This page lists students currently without an accepted group.</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>
          <span className="font-medium">Assign Group to Topic:</span> record a leftover placement. The professor is not
          emailed; the students are.
        </li>
        <li>
          <span className="font-medium">Notify Unassigned Students:</span> email students who still need a placement.
        </li>
      </ul>

      <div className="mb-4 mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={() => router.push("/staff/accepted/assign")}>Assign Group to Topic</Button>
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMessage("");
            setError("");
            try {
              const result = await api<{ sent: number }>("/api/applications/notify-unassigned", { method: "POST" });
              setMessage(`Notified ${result.sent} unassigned student(s).`);
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "Could not send emails");
            } finally {
              setBusy(false);
            }
          }}
        >
          Notify Unassigned Students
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
              {columns.map((col) => (
                <th key={col.key} className="px-3 py-3">
                  <button type="button" className="uppercase" onClick={() => toggleSort(col.key)}>
                    {col.header}
                    {sortBy === col.key ? (order === "desc" ? " ↓" : " ↑") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={5}>
                  No data available in table
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="border-t align-top text-slate-700">
                  <td className="break-words px-3 py-3">{personDisplayName(row.firstName, row.lastName)}</td>
                  <td className="break-words px-3 py-3">{row.eid}</td>
                  <td className="break-words px-3 py-3">{row.studentId}</td>
                  <td className="break-words px-3 py-3">{row.programme ?? ""}</td>
                  <td className="break-words px-3 py-3">{row.course ?? ""}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
      <p className="mt-3 text-sm text-slate-400">
        Showing {filtered.length === 0 ? 0 : 1} to {filtered.length} of {filtered.length} entries
      </p>
      <p className="mt-4 text-sm">
        <Link href="/staff/accepted" className="text-[#0e7490]">
          Back to Accepted Groups
        </Link>
      </p>
    </div>
  );
}
