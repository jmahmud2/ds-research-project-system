"use client";

/** Staff Windows: academic year, term, topic collection, applications, and archive this term. */
import { useEffect, useState } from "react";
import { Button, Input, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

type Windows = {
  academicYear: string;
  term: string | null;
  termLabel: string;
  yearReady: boolean;
  topicsOpen: boolean;
  applicationsOpen: boolean;
  pendingCount: number;
  acceptedCount: number;
  canArchive: boolean;
  hint: string;
};

const TERMS = [
  { value: "SEM_A", label: "Sem A" },
  { value: "SEM_B", label: "Sem B" },
  { value: "SUMMER", label: "Summer" },
];

export default function WindowsPage() {
  const [windows, setWindows] = useState<Windows | null>(null);
  const [year, setYear] = useState("");
  const [term, setTerm] = useState("SEM_B");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<Windows>("/api/settings/windows");
    setWindows(data);
    setYear(data.academicYear || year);
    if (data.term) setTerm(data.term);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load windows"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  return (
    <div className="max-w-3xl space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">Windows</span>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">Windows</h1>
        <p className="mt-1 text-sm text-slate-600">
          Set the academic year and the term, then open topic collection so professors can post topics, and open
          applications so groups can apply. Both windows start closed. Opening applications emails students. DSC6002 is
          usually Semester B or Summer. DSC6022 is usually Semester B. After you archive this term, the year is cleared
          and both windows close.
        </p>
      </div>
      {windows ? <p className="text-sm text-slate-700">{windows.hint}</p> : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => api("/api/settings/term", { method: "PUT", body: JSON.stringify({ academicYear: year.trim(), term }) }),
            "Academic year and term saved. Windows are closed.",
          );
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Academic year</span>
          <Input value={year} onChange={(e) => setYear(e.target.value)} placeholder="2026-27" className="w-40" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Term</span>
          <Select value={term} onChange={setTerm} options={TERMS} className="w-40" />
        </label>
        <Button type="submit" disabled={busy}>
          Save year and term
        </Button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Topic collection</h2>
          <p className="mt-1 text-sm text-slate-600">
            {windows?.topicsOpen ? "Open. Professors can post and edit topics." : "Closed."}
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              disabled={busy || !windows?.yearReady || windows.topicsOpen}
              onClick={() => void run(() => api("/api/settings/topics", { method: "PUT", body: JSON.stringify({ open: true }) }), "Topic collection is open.")}
            >
              Open
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !windows?.topicsOpen}
              onClick={() => void run(() => api("/api/settings/topics", { method: "PUT", body: JSON.stringify({ open: false }) }), "Topic collection is closed.")}
            >
              Close
            </Button>
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Applications</h2>
          <p className="mt-1 text-sm text-slate-600">
            {windows?.applicationsOpen ? "Open. Groups can apply. Students were emailed when this opened." : "Closed."}
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              disabled={busy || !windows?.yearReady || windows.applicationsOpen}
              onClick={() =>
                void run(
                  () => api("/api/settings/applications", { method: "PUT", body: JSON.stringify({ open: true }) }),
                  "Applications are open. Students have been emailed.",
                )
              }
            >
              Open
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !windows?.applicationsOpen}
              onClick={() =>
                void run(
                  () => api("/api/settings/applications", { method: "PUT", body: JSON.stringify({ open: false }) }),
                  "Applications are closed.",
                )
              }
            >
              Close
            </Button>
          </div>
        </section>
      </div>
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Archive this term</h2>
        <p className="mt-1 text-sm text-slate-600">
          {windows
            ? `${windows.acceptedCount} accepted group${windows.acceptedCount === 1 ? "" : "s"}, ${windows.pendingCount} waiting.`
            : ""}{" "}
          Close both windows first. Waiting applications must be decided or withdrawn. Archiving saves the accepted
          groups, clears live topics and groups, and resets the year.
        </p>
        <Button
          className="mt-3"
          variant="danger"
          disabled={busy || !windows?.canArchive}
          onClick={() => {
            if (!confirm("Archive this term and reset Windows?")) return;
            void run(() => api("/api/archives", { method: "POST", body: "{}" }), "This term is archived. Windows are reset.");
          }}
        >
          Archive this term
        </Button>
      </section>
    </div>
  );
}
