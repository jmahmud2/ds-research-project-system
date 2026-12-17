"use client";

/** One academic year of student projects. Programme and course instead of Capstone project type. */
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DownloadButton } from "@/components/DownloadButton";
import { PageCrumb } from "@/components/PageChrome";
import { ShowingLine } from "@/components/ListChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { Input } from "@/components/ui";
import { api } from "@/lib/api";

type Archive = {
  id: number;
  label: string;
  academicYear: string;
  termSummary: string;
  recordCount: number;
};

type RecordRow = {
  id: number;
  termLabel: string;
  groupName: string;
  groupNumber: string | null;
  course: string;
  programme: string;
  topicTitle: string;
  supervisorName: string;
  studentEid: string;
  studentName: string;
  studentId: string | null;
};

type Row = {
  key: string;
  lastName: string;
  name: string;
  eid: string;
  studentId: string;
  projectTitle: string;
  programme: string;
  course: string;
  groupName: string;
  groupNumber: string;
  supervisor: string;
  term: string;
};

type SortKey = keyof Row;

export default function AcademicYearProjectsPage() {
  const params = useParams<{ id: string }>();
  const [year, setYear] = useState<Archive | null>(null);
  const [apps, setApps] = useState<RecordRow[]>([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("name");
  const [order, setOrder] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    api<{ archive: Archive }>(`/api/archives/${params.id}`)
      .then((data) => setYear(data.archive))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load year"));
    api<{ records: RecordRow[] }>(`/api/archives/${params.id}/records`)
      .then((data) => setApps(data.records))
      .catch(() => setApps([]));
  }, [params.id]);

  const rows = useMemo<Row[]>(
    () =>
      apps.map((row) => ({
        key: String(row.id),
        lastName: row.studentName,
        name: row.studentName,
        eid: row.studentEid,
        studentId: row.studentId ?? "",
        projectTitle: row.topicTitle,
        programme: row.programme,
        course: row.course,
        groupName: row.groupName,
        groupNumber: row.groupNumber ?? "",
        supervisor: row.supervisorName,
        term: row.termLabel,
      })),
    [apps],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? rows.filter((row) => Object.values(row).join(" ").toLowerCase().includes(q)) : [...rows];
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
    { key: "name", header: "Name" },
    { key: "eid", header: "Student EID" },
    { key: "studentId", header: "Student ID" },
    { key: "projectTitle", header: "Project Title" },
    { key: "programme", header: "Programme" },
    { key: "course", header: "Course" },
    { key: "term", header: "Term" },
    { key: "groupName", header: "Group Name" },
    { key: "groupNumber", header: "Group Number" },
    { key: "supervisor", header: "Project Supervisor" },
  ];

  return (
    <div className="w-full min-w-0">
      <PageCrumb
        items={[
          { href: "/staff/archives", label: "Academic Year Management" },
          "Academic Year and Student Projects",
        ]}
      />
      <h1 className="text-2xl font-semibold">Academic Year and Student Projects</h1>
      <p className="mt-1 text-sm text-slate-600">
        This page provides an overview of student projects associated with their respective academic years
        {year ? ` (${year.label})` : ""}. Here, you can view detailed information about each project, including the
        students involved and the project details for each academic year. Sem B and Summer share this table; Term is a
        column so the two offerings are not mixed up.
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>
          <span className="font-medium">Download:</span> A CSV or Excel file can be obtained by clicking the Download
          button.
        </li>
      </ul>
      <div className="mb-4 mt-4">
        <DownloadButton
          label="Download"
          csv={{ path: `/api/archives/${params.id}/export?format=csv`, filename: "academic-year-projects.csv" }}
          xlsx={{ path: `/api/archives/${params.id}/export?format=xlsx`, filename: "academic-year-projects.xlsx" }}
        />
      </div>
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}
      <div className="mb-3 flex justify-end">
        <label className="flex min-w-0 w-full items-center gap-2 text-sm sm:w-auto">
          Search:
          <Input value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 sm:w-56" />
        </label>
      </div>
      <ScrollTable showSwipeHint={false}>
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
                <td className="px-3 py-8 text-center text-slate-500" colSpan={10}>
                  No data available in table
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.key} className="border-t align-top text-slate-700">
                  <td className="break-words px-3 py-3">{row.name}</td>
                  <td className="break-words px-3 py-3">{row.eid}</td>
                  <td className="break-words px-3 py-3">{row.studentId}</td>
                  <td className="break-words px-3 py-3">{row.projectTitle}</td>
                  <td className="break-words px-3 py-3">{row.programme}</td>
                  <td className="break-words px-3 py-3">{row.course}</td>
                  <td className="px-3 py-3">{row.term}</td>
                  <td className="break-words px-3 py-3">{row.groupName}</td>
                  <td className="break-words px-3 py-3">{row.groupNumber}</td>
                  <td className="break-words px-3 py-3">{row.supervisor}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
      <ShowingLine count={filtered.length} />
    </div>
  );
}
