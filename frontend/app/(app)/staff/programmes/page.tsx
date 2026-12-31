"use client";

/** Staff Programme Management: name, course code, and group size on one page. */
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton } from "@/components/ActionIcons";
import { SearchField, ShowingLine, filterBySearch } from "@/components/ListChrome";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { useConfirm } from "@/components/ConfirmModal";
import { Button, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { groupSizeLabel, type StudyProgramme } from "@/lib/programmes";

export default function ProgrammeManagementPage() {
  const [rows, setRows] = useState<StudyProgramme[]>([]);
  const [name, setName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [groupMin, setGroupMin] = useState("5");
  const [groupMax, setGroupMax] = useState("5");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [edits, setEdits] = useState<Record<number, { courseCode: string; groupMin: string; groupMax: string }>>({});
  const { confirm, dialog } = useConfirm();

  async function load() {
    const data = await api<{ programmes: StudyProgramme[] }>("/api/programmes");
    setRows(data.programmes);
    setEdits(
      Object.fromEntries(
        data.programmes.map((row) => [
          row.id,
          { courseCode: row.courseCode, groupMin: String(row.groupMin), groupMax: String(row.groupMax) },
        ]),
      ),
    );
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load programmes"));
  }, []);

  const filtered = useMemo(() => filterBySearch(rows, search, (row) => `${row.name} ${row.courseCode}`), [rows, search]);

  function editFor(row: StudyProgramme) {
    return edits[row.id] ?? { courseCode: row.courseCode, groupMin: String(row.groupMin), groupMax: String(row.groupMax) };
  }

  return (
    <div className="space-y-4">
      <PageCrumb items={["Programme Management"]} />
      <div>
        <h1 className="text-2xl font-semibold">Programme Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          Each master’s programme has one course code and a group size. The first run includes MSDS (DSC6002, groups of
          5) and MSAIFS (DSC6022, groups of 4 or 5). To change a course code, type the new code and save. Students,
          topics, and groups on that programme that still have the old code are updated. Two programmes cannot share a
          course. You cannot remove a programme while students are still assigned to it.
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
          if (!courseCode.trim()) {
            setError("Enter a course code.");
            return;
          }
          setBusy(true);
          setError("");
          setMessage("");
          try {
            await api("/api/programmes", {
              method: "POST",
              body: JSON.stringify({
                name: name.trim(),
                courseCode: courseCode.trim(),
                groupMin: Number(groupMin),
                groupMax: Number(groupMax),
              }),
            });
            setName("");
            setCourseCode("");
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
            className="min-w-0 w-full sm:w-48"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Course code</span>
          <Input
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
            placeholder="DSC6002"
            className="min-w-0 w-full sm:w-40"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Group min</span>
          <Input
            type="number"
            min={2}
            max={20}
            value={groupMin}
            onChange={(e) => setGroupMin(e.target.value)}
            className="w-24"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Group max</span>
          <Input
            type="number"
            min={2}
            max={20}
            value={groupMax}
            onChange={(e) => setGroupMax(e.target.value)}
            className="w-24"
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
              <th className="whitespace-nowrap px-3 py-2.5 text-left">Course</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-left">Group size</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={4}>
                  No data available in table
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const edit = editFor(row);
                const dirty =
                  edit.courseCode !== row.courseCode ||
                  Number(edit.groupMin) !== row.groupMin ||
                  Number(edit.groupMax) !== row.groupMax;
                return (
                  <tr key={row.id} className="border-t align-middle text-slate-700">
                    <td className="px-3 py-2.5">{row.name}</td>
                    <td className="px-3 py-2.5">
                      <Input
                        value={edit.courseCode}
                        onChange={(e) =>
                          setEdits((prev) => ({
                            ...prev,
                            [row.id]: { ...edit, courseCode: e.target.value.toUpperCase() },
                          }))
                        }
                        className="w-40"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          min={2}
                          max={20}
                          value={edit.groupMin}
                          onChange={(e) =>
                            setEdits((prev) => ({ ...prev, [row.id]: { ...edit, groupMin: e.target.value } }))
                          }
                          className="w-16"
                        />
                        <span className="text-slate-400">–</span>
                        <Input
                          type="number"
                          min={2}
                          max={20}
                          value={edit.groupMax}
                          onChange={(e) =>
                            setEdits((prev) => ({ ...prev, [row.id]: { ...edit, groupMax: e.target.value } }))
                          }
                          className="w-16"
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          disabled={!dirty || busy}
                          onClick={async () => {
                            if (edit.courseCode !== row.courseCode) {
                              const ok = await confirm(
                                `Change ${row.name} from ${row.courseCode || "no course"} to ${edit.courseCode}? Students, topics, and groups on ${row.name} that still use the old code will be updated.`,
                                { title: "Save programme?", confirmLabel: "Save" },
                              );
                              if (!ok) return;
                            }
                            setBusy(true);
                            setError("");
                            setMessage("");
                            try {
                              await api(`/api/programmes/${row.id}`, {
                                method: "PATCH",
                                body: JSON.stringify({
                                  courseCode: edit.courseCode,
                                  groupMin: Number(edit.groupMin),
                                  groupMax: Number(edit.groupMax),
                                  retarget: true,
                                }),
                              });
                              setMessage(
                                `${row.name} is now ${edit.courseCode} (groups ${groupSizeLabel({
                                  groupMin: Number(edit.groupMin),
                                  groupMax: Number(edit.groupMax),
                                })}).`,
                              );
                              await load();
                            } catch (err) {
                              setError(err instanceof ApiError ? err.message : "Could not save programme");
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Save
                        </Button>
                        <DeleteIconButton
                          onClick={async () => {
                            if (
                              !(await confirm(`Remove ${row.name}? Students must not still be on this programme.`, {
                                title: "Remove programme?",
                                confirmLabel: "Remove",
                                confirmVariant: "danger",
                              }))
                            )
                              return;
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
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </ScrollTable>
      <ShowingLine count={filtered.length} />
      {dialog}
    </div>
  );
}
