"use client";

/** Staff Course Management: add or remove research-project course codes. Cannot delete a code still assigned to a user. */
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton } from "@/components/ActionIcons";
import { SearchField, ShowingLine, filterBySearch } from "@/components/ListChrome";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { Button, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { StudyCourse } from "@/lib/courses";

export default function CourseManagementPage() {
  const [rows, setRows] = useState<StudyCourse[]>([]);
  const [code, setCode] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ courses: StudyCourse[] }>("/api/courses");
    setRows(data.courses);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load courses"));
  }, []);

  const filtered = useMemo(() => filterBySearch(rows, search, (row) => row.code), [rows, search]);

  return (
    <div className="space-y-4">
      <PageCrumb items={["Course Management"]} />
      <div>
        <h1 className="text-2xl font-semibold">Course Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          List the research project course codes. DSC6002 is for MSDS and DSC6022 is for MSAIFS. User Management picks a
          course from this list. You cannot remove a code while students are still assigned to it.
        </p>
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!code.trim()) {
            setError("Enter a course code.");
            return;
          }
          setBusy(true);
          setError("");
          setMessage("");
          try {
            await api("/api/courses", { method: "POST", body: JSON.stringify({ code: code.trim() }) });
            setCode("");
            setMessage("Course added.");
            await load();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not add course");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Course code</span>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="DSC6002"
            className="min-w-0 w-full sm:w-72"
          />
        </label>
        <Button type="submit" disabled={busy} className="bg-[#22c55e] hover:bg-[#16a34a]">
          Add Course
        </Button>
      </form>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <SearchField value={search} onChange={setSearch} />
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr className="align-middle">
              <th className="whitespace-nowrap px-3 py-2.5 text-left">Course</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={2}>
                  No data available in table
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="border-t align-middle text-slate-700">
                  <td className="px-3 py-2.5">{row.code}</td>
                  <td className="px-3 py-2.5">
                    <DeleteIconButton
                      onClick={async () => {
                        if (!confirm(`Remove ${row.code}? Students must not still be on this course.`)) return;
                        setError("");
                        setMessage("");
                        try {
                          await api(`/api/courses/${row.id}`, { method: "DELETE" });
                          setMessage(`${row.code} removed.`);
                          await load();
                        } catch (err) {
                          setError(err instanceof ApiError ? err.message : "Could not remove course");
                        }
                      }}
                    />
                  </td>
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
