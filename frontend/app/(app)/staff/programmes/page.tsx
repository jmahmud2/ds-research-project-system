"use client";

/** Staff Programme Management: add/remove master’s programme names. Cannot delete a name still assigned to a user. */
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton } from "@/components/ActionIcons";
import { SearchField, ShowingLine, filterBySearch } from "@/components/ListChrome";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { Button, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { StudyProgramme } from "@/lib/programmes";

export default function ProgrammeManagementPage() {
  const [rows, setRows] = useState<StudyProgramme[]>([]);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ programmes: StudyProgramme[] }>("/api/programmes");
    setRows(data.programmes);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load programmes"));
  }, []);

  const filtered = useMemo(() => filterBySearch(rows, search, (row) => row.name), [rows, search]);

  return (
    <div className="space-y-4">
      <PageCrumb items={["Programme Management"]} />
      <div>
        <h1 className="text-2xl font-semibold">Programme Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          List the master’s programmes that use this system, by name. The first run includes MSDS and MSAIFS. User
          Management picks a programme from this list. You cannot remove a name while students are still assigned to it.
        </p>
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) {
            setError("Enter a programme name.");
            return;
          }
          setBusy(true);
          setError("");
          setMessage("");
          try {
            await api("/api/programmes", { method: "POST", body: JSON.stringify({ name: name.trim() }) });
            setName("");
            setMessage("Programme added.");
            await load();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not add programme");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Programme name</span>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="MSDS"
            className="min-w-0 w-full sm:w-72"
          />
        </label>
        <Button type="submit" disabled={busy} className="bg-[#22c55e] hover:bg-[#16a34a]">
          Add Programme
        </Button>
      </form>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <SearchField value={search} onChange={setSearch} />
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr className="align-middle">
              <th className="whitespace-nowrap px-3 py-2.5 text-left">Programme</th>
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
                        if (!confirm(`Remove ${row.name}? Students must not still be on this programme.`)) return;
                        setError("");
                        setMessage("");
                        try {
                          await api(`/api/programmes/${row.id}`, { method: "DELETE" });
                          setMessage(`${row.name} removed.`);
                          await load();
                        } catch (err) {
                          setError(err instanceof ApiError ? err.message : "Could not remove programme");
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
