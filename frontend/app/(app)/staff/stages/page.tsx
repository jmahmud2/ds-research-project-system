"use client";

/** Staff Stage Management: academic year, term, dated stages, archive this term. */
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
  yearReady: boolean;
  pendingCount: number;
  acceptedCount: number;
  canArchive: boolean;
  hint: string;
  stages: Stage[];
};

const TERMS = [
  { value: "SEM_B", label: "Sem B" },
  { value: "SUMMER", label: "Summer" },
];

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
  const [term, setTerm] = useState("SEM_B");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const next = await api<Snapshot>("/api/settings/windows");
    setData(next);
    setYear(next.academicYear || currentAcademicYear());
    if (next.term) setTerm(next.term);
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
        Set the academic year and term (Sem B or Summer only), then set the start and end dates for each stage. A stage
        is open on those calendar days. Allocate group quotas on Supervision Quota before topic entry can open. There is
        one term at a time. Archive this term when you are finished: accepted groups are stored, live topics and groups
        are cleared, and the year is reset.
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
                body: JSON.stringify({ academicYear: year.trim(), term }),
              }),
            "Academic year and term saved. Set the stage dates below.",
          );
        }}
      >
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Academic Year:</span>
          <Select value={year} onChange={setYear} options={academicYearOptions(year)} className="w-56" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Term:</span>
          <Select value={term} onChange={setTerm} options={TERMS} className="w-40" />
        </label>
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
                        <EditIconButton href={`/staff/stages/${stage.id}/edit`} />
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
                ? "Store accepted groups and clear this term."
                : "No stage can be open today. Waiting applications must be decided or withdrawn first."
            }
            className="rounded-md bg-[#ef5b5b] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#e04848] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => {
              if (!confirm("Archive this term? Accepted groups are stored. Live topics and groups are cleared.")) return;
              void run(
                () => api("/api/archives", { method: "POST", body: "{}" }),
                "This term is archived. Stage dates are cleared.",
              );
            }}
          >
            Archive This Term
          </button>
        </div>
        <p className="text-sm text-slate-500">
          {data
            ? `${data.acceptedCount} accepted group${data.acceptedCount === 1 ? "" : "s"}, ${data.pendingCount} waiting.`
            : ""}{" "}
          Use this after the term is finished, in place of opening another round.
        </p>
      </div>
      <PageCopyright />
    </div>
  );
}
