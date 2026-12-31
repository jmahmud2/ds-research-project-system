"use client";

/** Academic year list. One row per year; Term is its own column (Sem B / Summer), like dissertation Pairings. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DeleteIconButton, ViewIconButton } from "@/components/ActionIcons";
import { DownloadButton } from "@/components/DownloadButton";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { useConfirm } from "@/components/ConfirmModal";
import { Button, Select } from "@/components/ui";
import { academicYearOptions, currentAcademicYear, formatAcademicYear } from "@/lib/academicYear";
import { api, ApiError } from "@/lib/api";

type Archive = {
  id: number;
  label: string;
  academicYear: string;
  termSummary: string;
  createdAt: string;
  recordCount: number;
  isCurrent: boolean;
};

type Cycle = {
  academicYear: string;
  yearReady: boolean;
  yearComplete: boolean;
  nextTermLabel: string;
};

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
}

export default function ArchivesPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Archive[]>([]);
  const [cycle, setCycle] = useState<Cycle | null>(null);
  const [label, setLabel] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const { confirm, dialog } = useConfirm();

  async function load() {
    const [archiveData, windows] = await Promise.all([
      api<{ archives: Archive[] }>("/api/archives"),
      api<Cycle>("/api/settings/windows"),
    ]);
    setRows(archiveData.archives);
    setCycle(windows);
    setLabel(windows.academicYear || currentAcademicYear());
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load archives"));
  }, []);

  const canAddYear = Boolean(cycle && (!cycle.yearReady || cycle.yearComplete));

  return (
    <div className="w-full min-w-0">
      <PageCrumb items={["Academic Year Management"]} />
      <h1 className="text-2xl font-semibold">Academic Year Management</h1>
      <p className="mt-1 text-sm text-slate-600">Easily manage academic years. View years in the list.</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>
          <span className="font-medium">Add Academic Year:</span> Use this after both Sem B and Summer for the previous
          year are archived on Stage Management (or when no year is open). Archiving a term stores accepted groups,
          removes every student from User Management, keeps topics, and resets every professor’s allocated quota to 0.
          Archive on Stage Management only after End Session. Undo an accidental archive there, not with Delete here.
          The new year always starts at Sem B. Supervision quotas start at 0.
        </li>
        <li>
          <span className="font-medium">Delete:</span> Removes the stored student projects for that year (Sem B and
          Summer snapshots). The live year, groups, and User Management are not changed. Export first if you still need
          the history.
        </li>
        <li>
          <span className="font-medium">Download:</span> From the year list, or from a year&apos;s project table, download a CSV, Excel, or OpenDocument file of that year&apos;s student projects.
        </li>
        <li>
          <span className="font-medium">Upload Academic Year:</span> Import a previous year&apos;s student projects.
          You will be asked to enter the academic year.
        </li>
      </ul>
      <p className="mt-2 text-sm text-red-600">Always proceed with caution; deletions are permanent.</p>

      <div className="mb-4 mt-4 flex flex-wrap items-end gap-2">
        <Button onClick={() => router.push("/staff/archives/upload")}>Upload Academic Year</Button>
        {adding ? (
          <>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">Academic Year</span>
              <Select value={label} onChange={setLabel} options={academicYearOptions(label)} className="min-w-0 w-full sm:w-56" />
            </label>
            <Button
              variant="success"
              onClick={async () => {
                if (!label.trim()) {
                  setMessage("Enter an academic year.");
                  return;
                }
                if (
                  !(await confirm(
                    `Start ${formatAcademicYear(label)} at Sem B? Summer opens only after you archive Sem B.`,
                    { title: "Start academic year?", confirmLabel: "Start year" },
                  ))
                ) {
                  return;
                }
                try {
                  setMessage("");
                  setError("");
                  await api("/api/settings/term", { method: "PUT", body: JSON.stringify({ academicYear: label.trim() }) });
                  setAdding(false);
                  await load();
                } catch (err) {
                  setMessage(err instanceof ApiError ? err.message : "Could not add academic year");
                }
              }}
            >
              Submit
            </Button>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <Button
            variant="success"
            disabled={!canAddYear}
            title={
              canAddYear
                ? "Start the next academic year at Sem B."
                : "Archive Sem B and Summer for the current year on Stage Management first."
            }
            onClick={() => setAdding(true)}
          >
            Add Academic Year
          </Button>
        )}
      </div>
      {message ? <p className="mb-3 text-sm text-red-600">{message}</p> : null}
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <ScrollTable showSwipeHint={false}>
        <table className={tableClass}>
          <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">Academic Year</th>
              <th className="px-3 py-3">Term</th>
              <th className="px-3 py-3">Date Created</th>
              <th className="px-3 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={4}>
                  No data available in table
                </td>
              </tr>
            ) : (
              rows.map((year) => (
                <tr key={year.academicYear} className="border-t text-slate-700">
                  <td className="px-3 py-3">
                    <span className="font-medium">{year.label || "—"}</span>
                    {year.isCurrent ? (
                      <span className="ml-2 rounded bg-[#0e7490] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Current
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-3">{year.termSummary || "—"}</td>
                  <td className="px-3 py-3">{formatDate(year.createdAt)}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DownloadButton
                        label="Download"
                        path={`/api/archives/${year.academicYear}/export`}
                        filename={`${year.academicYear.replace("/", "-")}-projects`}
                      />
                      <ViewIconButton href={`/staff/archives/${year.academicYear}`} />
                      {year.id === 0 ? null : (
                        <DeleteIconButton
                          onClick={async () => {
                            if (
                              !(await confirm(
                                `Delete the ${year.label} archive? Stored Sem B and Summer student projects are removed. Export first if you still need the history. Live students and the current year are not removed.`,
                                { title: "Delete archive?", confirmLabel: "Delete", confirmVariant: "danger" },
                              ))
                            )
                              return;
                            try {
                              await api(`/api/archives/${year.academicYear}`, { method: "DELETE" });
                              setMessage("");
                              await load();
                            } catch (err) {
                              setMessage(err instanceof ApiError ? err.message : "Could not delete year");
                            }
                          }}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
      {dialog}
    </div>
  );
}
