"use client";

/** Staff Participating Departments. Professors pick a home department from this list. */
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton } from "@/components/ActionIcons";
import { SearchField, ShowingLine, filterBySearch } from "@/components/ListChrome";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { Button, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

type Department = { id: number; name: string };

export default function ParticipatingDepartmentsPage() {
  const [rows, setRows] = useState<Department[]>([]);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ departments: Department[] }>("/api/departments");
    setRows(data.departments);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load departments"));
  }, []);

  const filtered = useMemo(() => filterBySearch(rows, search, (row) => row.name), [rows, search]);

  return (
    <div className="space-y-4">
      <PageCrumb items={["Participating Departments"]} />
      <div>
        <h1 className="text-2xl font-semibold">Participating Departments</h1>
        <p className="mt-1 text-sm text-slate-600">
          List the departments professors can belong to. Professor accounts in User Management pick from this list.
          Removing a department does not change accounts that already use it.
        </p>
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) {
            setError("Enter a department name.");
            return;
          }
          setBusy(true);
          setError("");
          setMessage("");
          try {
            await api("/api/departments", { method: "POST", body: JSON.stringify({ name: name.trim() }) });
            setName("");
            setMessage("Department added.");
            await load();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not add department");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Department name</span>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Computer Science"
            className="min-w-0 w-full sm:w-72"
          />
        </label>
        <Button type="submit" disabled={busy} className="bg-[#22c55e] hover:bg-[#16a34a]">
          Add Department
        </Button>
      </form>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <SearchField value={search} onChange={setSearch} />
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr className="align-middle">
              <th className="whitespace-nowrap px-3 py-2.5 text-left">Department</th>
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
                  <td className="px-3 py-2.5">{row.name}</td>
                  <td className="px-3 py-2.5">
                    <DeleteIconButton
                      onClick={async () => {
                        if (!confirm(`Remove ${row.name} from Participating Departments?`)) return;
                        setError("");
                        setMessage("");
                        try {
                          await api(`/api/departments/${row.id}`, { method: "DELETE" });
                          setMessage(`${row.name} removed.`);
                          await load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Could not remove department");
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
