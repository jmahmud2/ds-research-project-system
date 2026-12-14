"use client";

/** Staff Stage Management: academic year, Sem B then Summer, dated stages, archive this term. */
import { useEffect, useState } from "react";
import { EditIconButton } from "@/components/ActionIcons";
import { PageCopyright, PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { Button, Select } from "@/components/ui";
import { academicYearOptions, currentAcademicYear, formatAcademicYear } from "@/lib/academicYear";
import { api, ApiError } from "@/lib/api";

type Stage = {
  id: number;
  code: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  open: boolean;
};

type Snapshot = {
  academicYear: string;
  term: string | null;
  termLabel: string;
  nextTerm: string | null;
  nextTermLabel: string;
  archivedTerms: string[];
  yearComplete: boolean;
  yearReady: boolean;
  pendingCount: number;
  acceptedCount: number;
  canArchive: boolean;
  quotasReady: boolean;
  missingQuotaNames: string[];
  hint: string;
  stages: Stage[];
};

function formatDate(value: string | null) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export default function StagesPage() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [year, setYear] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const next = await api<Snapshot>("/api/settings/windows");
    setData(next);
    setYear(next.academicYear || currentAcademicYear());
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Unable to load stages"));
  }, []);

  async function run(action: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(ok);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  const anyOpen = Boolean(data?.yearReady && data.stages.some((stage) => stage.open));

  return (
    <div className="max-w-6xl">
      <PageCrumb items={["Stage Management"]} />
      <h1 className="text-2xl font-semibold">Stage Management</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">
        First set the academic year. Then allocate a group quota to every active professor on Supervision Quota. Only
        after that can you set stage start and end dates. A stage is open on those calendar days. Students are emailed
        accept/reject results after the last day of the professor decision stage. Terms always run Sem B, then Summer. Archive this term when you are finished: accepted groups are stored, every student is removed from
        User Management, groups are cleared, topics are kept, and every professor’s allocated quota is reset to 0. After
        Sem B, Summer opens (allocate quotas again, then upload the next students). After Summer, the year is complete.
      </p>
      {data?.hint ? <p className="mb-4 text-sm text-slate-700">{data.hint}</p> : null}
      {message ? <p className="mb-4 text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      <form
        className="mb-8 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () =>
              api("/api/settings/term", {
                method: "PUT",
                body: JSON.stringify({ academicYear: year.trim() }),
              }),
            "Academic year saved. The term follows Sem B, then Summer.",
          );
        }}
      >
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Academic Year:</span>
          <Select value={year} onChange={setYear} options={academicYearOptions(year)} className="w-56" />
        </label>
        <p className="pb-1 text-sm text-slate-700">
          Term:{" "}
          <span className="font-medium">
            {data?.yearReady ? data.termLabel : data?.nextTermLabel || "Sem B"}
          </span>
          <span className="ml-2 text-slate-500">
            {data?.term === "SEM_B"
              ? "Summer opens after you archive Sem B."
              : data?.term === "SUMMER"
                ? "This is the last term for the year."
                : "The year starts at Sem B."}
          </span>
        </p>
        <Button type="submit" disabled={busy}>
          Update
        </Button>
      </form>

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">
            {data?.yearReady ? `${formatAcademicYear(data.academicYear)} ${data.termLabel}` : "This Term"}
          </h2>
          {anyOpen ? <span className="text-xs font-medium uppercase text-teal-700">Started</span> : null}
        </div>
        <ScrollTable>
          <table className={tableClass}>
            <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Stage ID</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Start Date</th>
                <th className="px-4 py-3">End Date</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(data?.stages ?? []).length === 0 ? (
                <tr>
                  <td className="px-3 py-8 text-center text-slate-500" colSpan={5}>
                    No data available in table
                  </td>
                </tr>
              ) : (
                (data?.stages ?? []).map((stage, index) => (
                  <tr key={stage.id} className="border-t text-slate-700">
                    <td className="px-4 py-3">{index + 1}</td>
                    <td className="px-4 py-3">{stage.description}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(stage.startDate)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(stage.endDate)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        {data?.quotasReady ? (
                          <EditIconButton href={`/staff/stages/${stage.id}/edit`} />
                        ) : (
                          <span
                            className="text-xs text-slate-400"
                            title={
                              data?.missingQuotaNames?.length
                                ? `Allocate quotas first. Missing: ${data.missingQuotaNames.join(", ")}`
                                : "Set the academic year, then allocate quotas, then edit dates."
                            }
                          >
                            Quotas first
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollTable>
      </section>

      <div className="mb-10">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">Archive This Term</h2>
          <button
            type="button"
            disabled={busy || !data?.canArchive}
            title={
              data?.canArchive
                ? "Store accepted groups, keep topics, and reset quotas to 0."
                : "No stage can be open today. Waiting applications must be decided or withdrawn first."
            }
            className="rounded-md bg-[#ef5b5b] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#e04848] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => {
              if (
                !confirm(
                  data?.term === "SEM_B"
                    ? "Archive Sem B? Accepted groups are stored. All students are removed from User Management, matching Capstone. Groups are cleared. Topics stay. Every professor’s allocated quota is reset to 0. Summer then opens; allocate quotas again, then upload the Summer students."
                    : "Archive Summer? Accepted groups are stored. All remaining students are removed from User Management. Groups are cleared. Topics stay. Every professor’s allocated quota is reset to 0. This academic year is then complete.",
                )
              )
                return;
              void run(
                () => api("/api/archives", { method: "POST", body: "{}" }),
                data?.term === "SEM_B"
                  ? "Sem B is archived. Summer is now the current term. Allocate quotas again, then set the stage dates."
                  : "Summer is archived. This academic year is complete. Allocate quotas again when you start the next year.",
              );
            }}
          >
            Archive {data?.termLabel || "This Term"}
          </button>
        </div>
        <p className="text-sm text-slate-500">
          {data
            ? `${data.acceptedCount} accepted group${data.acceptedCount === 1 ? "" : "s"}, ${data.pendingCount} waiting.`
            : ""}{" "}
          Use this after the term is finished. Empty terms can still be archived so the next one can open.
        </p>
      </div>
      <PageCopyright />
    </div>
  );
}
