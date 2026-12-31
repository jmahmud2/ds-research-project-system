"use client";

/** Staff Stage Management: academic year, Sem B then Summer, Capstone-style rounds, archive this term. */
import { useEffect, useMemo, useState } from "react";
import { EditIconButton } from "@/components/ActionIcons";
import { PageCopyright, PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass } from "@/components/ScrollTable";
import { useConfirm } from "@/components/ConfirmModal";
import { Button, Select } from "@/components/ui";
import { academicYearOptions, currentAcademicYear, formatAcademicYear } from "@/lib/academicYear";
import { api, ApiError } from "@/lib/api";

type Stage = {
  id: number;
  round: number;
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
  sessionEnded: boolean;
  archiveBlockedReason: string | null;
  canUndoArchive: boolean;
  undoArchiveId: number | null;
  undoArchiveLabel: string;
  quotasReady: boolean;
  missingQuotaNames: string[];
  hint: string;
  stages: Stage[];
  enabledRound: number;
  startedRound: number;
  nextRound: number;
  currentRoundOver: boolean;
  canEnableNext: boolean;
  canStartEnabled: boolean;
  canStartAnotherRound: boolean;
  canEndSession: boolean;
  allStudentsPlaced: boolean;
};

function formatDate(value: string | null) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function ordinal(round: number) {
  if (round === 1) return "1st";
  if (round === 2) return "2nd";
  if (round === 3) return "3rd";
  return `${round}th`;
}

function roundTitle(round: number) {
  return `${ordinal(round)} Round`;
}

function enableLabel(round: number) {
  return round > 3 ? "Enable Another Round" : `Enable ${ordinal(round)} Round`;
}

export default function StagesPage() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [year, setYear] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { confirm, dialog } = useConfirm();

  async function load() {
    const next = await api<Snapshot>("/api/settings/windows");
    setData(next);
    setYear(next.academicYear || currentAcademicYear());
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Unable to load stages"));
  }, []);

  async function run(action: () => Promise<Snapshot | unknown>, ok?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      if (result && typeof result === "object" && "stages" in result) {
        setData(result as Snapshot);
        setYear((result as Snapshot).academicYear || year);
      } else {
        await load();
      }
      if (ok) setMessage(ok);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  const byRound = useMemo(() => {
    const map = new Map<number, Stage[]>();
    for (const stage of data?.stages ?? []) {
      const list = map.get(stage.round) ?? [];
      list.push(stage);
      map.set(stage.round, list);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [data?.stages]);

  return (
    <div className="max-w-6xl">
      <PageCrumb items={["Stage Management"]} />
      <h1 className="text-2xl font-semibold">Stage Management</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">
        First set the academic year. Then allocate a group quota to every active professor on Supervision Quota. Enable a
        round to create its stages, set the dates, then start the round. Professors enter topics in the first round only.
        Students may apply to one live topic per round. A rejected group may apply to another topic in the same round
        (the rejected topic stays hidden). Professors and students follow the stage dates; staff can enable or start the
        next round, end the session, and archive without waiting for those dates. Ending the session clears the round
        schedule and resets every professor’s allocated quota to 0 for this semester. Terms always run Sem B, then
        Summer. Archive this term when you are finished: accepted groups are stored, students are removed, topics stay.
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

      <RoundActions
        data={data}
        busy={busy}
        onEnable={() =>
          void run(() =>
            api((data?.nextRound ?? 1) > 3 ? "/api/stages/enable-another-round" : "/api/stages/enable-round", {
              method: "POST",
              body: (data?.nextRound ?? 1) > 3 ? undefined : JSON.stringify({ round: data?.nextRound ?? 1 }),
            }),
          )
        }
        onStart={(round) =>
          void run(() => api("/api/stages/start-round", { method: "POST", body: JSON.stringify({ round }) }))
        }
        onEnd={async () => {
          if (
            !(await confirm(
              "End this session? The round schedule will be cleared and every professor’s allocated quota is reset to 0 for this semester.",
              { title: "End this session?", confirmLabel: "End session", confirmVariant: "danger" },
            ))
          ) {
            return;
          }
          await run(() => api("/api/stages/end-session", { method: "POST", body: "{}" }), "Session ended. Quotas are reset to 0.");
        }}
      />

      {byRound.map(([round, stages]) => (
        <RoundTable
          key={round}
          round={round}
          stages={stages}
          started={Boolean(data && round <= data.startedRound)}
          canStart={Boolean(
            data && round === data.enabledRound && data.canStartEnabled && (round !== 1 || data.quotasReady),
          )}
          showStart={Boolean(data && round === data.startedRound + 1 && round <= data.enabledRound)}
          busy={busy}
          blockedReason={startBlockedReason(data, round)}
          onStart={() => void run(() => api("/api/stages/start-round", { method: "POST", body: JSON.stringify({ round }) }))}
        />
      ))}

      <div className="mb-10">
        {data?.startedRound && data.startedRound > 0 && !data.canEnableNext && !data.canStartEnabled ? (
          <p className="text-sm text-slate-500">
            You can enable the next round now, or wait until {roundTitle(data.startedRound)} has ended.
          </p>
        ) : null}
        {data?.canStartEnabled && (data.enabledRound !== 1 || data.quotasReady) ? (
          <p className="text-sm text-slate-500">
            Check the dates for {roundTitle(data.enabledRound)}, then click Start {ordinal(data.enabledRound)} Round.
          </p>
        ) : null}
        {data?.enabledRound === 1 && data.canStartEnabled && !data.quotasReady ? (
          <p className="text-sm text-red-600">
            Allocate a group quota to every active professor on Supervision Quota before starting the session
            {data.missingQuotaNames.length > 0 ? `: ${data.missingQuotaNames.join(", ")}` : "."}
          </p>
        ) : null}
        {data?.allStudentsPlaced ? (
          <p className="text-sm text-slate-500">
            Every student has been accepted after {roundTitle(data.startedRound)}. End the session instead of enabling
            another round.
          </p>
        ) : null}
        {data?.canStartAnotherRound ? (
          <p className="text-sm text-slate-500">
            Three rounds are finished. Enable another round if more students still need a topic, or end the session.
          </p>
        ) : null}
      </div>

      <div className="mb-10">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">Archive This Term</h2>
          <button
            type="button"
            disabled={busy || !data?.canArchive}
            title={
              data?.canArchive
                ? "Store accepted groups, keep topics, and keep quotas at 0. You can undo this until you add students or start the next session."
                : (data?.archiveBlockedReason ?? "End the session first. Archive is only available after End Session.")
            }
            className="rounded-md bg-[#ef5b5b] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#e04848] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={async () => {
              const warning =
                data?.term === "SEM_B"
                  ? "Archive Sem B? Accepted groups are stored. All students are removed from User Management. Groups are cleared. Topics stay. Summer then opens; allocate quotas again, then upload the Summer students. You can undo this until you add students or start the next session."
                  : "Archive Summer? Accepted groups are stored. All remaining students are removed from User Management. Groups are cleared. Topics stay. This academic year is then complete. You can undo this until you start a new academic year.";
              if (
                !(await confirm(warning, {
                  title: "Archive this term?",
                  confirmLabel: "Archive",
                  confirmVariant: "danger",
                  requireText: "ARCHIVE",
                }))
              )
                return;
              void run(
                () => api("/api/archives", { method: "POST", body: "{}" }),
                data?.term === "SEM_B"
                  ? "Sem B is archived. Summer is now the current term. You can undo this archive until you add students or start the next session."
                  : "Summer is archived. This academic year is complete. You can undo this archive until you start a new academic year.",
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
          Archive is available only after you click End Session, and only if no applications are still waiting. Type
          ARCHIVE to confirm. If you archive by mistake, use Undo archive before you add students or start the next
          session.
        </p>
        {data?.canUndoArchive && data.undoArchiveId ? (
          <div className="mt-3">
            <Button
              disabled={busy}
              onClick={async () => {
                if (
                  !(await confirm(
                    `Undo ${data.undoArchiveLabel}? Students, groups, and applications from that term are restored. The stored archive snapshot is removed.`,
                    { title: "Undo archive?", confirmLabel: "Undo archive" },
                  ))
                )
                  return;
                void run(
                  () => api(`/api/archives/${data.undoArchiveId}/undo`, { method: "POST", body: "{}" }),
                  `${data.undoArchiveLabel} has been restored.`,
                );
              }}
            >
              Undo archive ({data.undoArchiveLabel})
            </Button>
          </div>
        ) : null}
      </div>
      <PageCopyright />
      {dialog}
    </div>
  );
}

function startRoundNumber(data: Snapshot | null) {
  if (!data) return 1;
  if (data.enabledRound > data.startedRound) return data.enabledRound;
  return Math.max(data.startedRound + 1, 1);
}

function startBlockedReason(data: Snapshot | null, round: number) {
  if (!data?.yearReady) return "Set the academic year first.";
  if (round !== data.startedRound + 1) return "Start the previous round first.";
  if (data.enabledRound < round) return "Enable this round and set the dates first.";
  if (data.allStudentsPlaced) return "Every student already has a project, so another round is not needed.";
  if (round === 1 && !data.quotasReady) {
    return data.missingQuotaNames.length > 0
      ? `Allocate a group quota to every active professor before starting the session. Missing: ${data.missingQuotaNames.join(", ")}`
      : "Allocate a group quota to every active professor before starting the session.";
  }
  if (!data.canStartEnabled) return "Set a start and end date for every stage in this round first.";
  return undefined;
}

function RoundActions({
  data,
  busy,
  onEnable,
  onStart,
  onEnd,
}: {
  data: Snapshot | null;
  busy: boolean;
  onEnable: () => void;
  onStart: (round: number) => void;
  onEnd: () => void;
}) {
  const nextRound = data?.nextRound || 1;
  const startRound = startRoundNumber(data);
  const startBlock = startBlockedReason(data, startRound);
  const canStart = !startBlock;
  return (
    <div className="mb-8 flex flex-wrap items-center gap-3">
      <h2 className="text-lg font-semibold">{roundTitle(nextRound)}</h2>
      <button
        type="button"
        disabled={busy || !data?.yearReady || !data.canEnableNext}
        title={
          data?.canEnableNext
            ? enableLabel(nextRound)
            : data?.allStudentsPlaced
              ? "Every student already has a project, so another round is not needed"
              : !data?.yearReady
                ? "Set the academic year first."
                : "Set the academic year first, or every student already has a project"
        }
        className="rounded-md bg-[#5c5c5c] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#4a4a4a] disabled:cursor-not-allowed disabled:opacity-50"
        onClick={onEnable}
      >
        {enableLabel(nextRound)}
      </button>
      <button
        type="button"
        disabled={busy || !canStart}
        title={startBlock ?? `Start ${ordinal(startRound)} Round`}
        className="rounded-md bg-[#0e7490] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#155e75] disabled:cursor-not-allowed disabled:opacity-50"
        onClick={() => onStart(startRound)}
      >
        Start {ordinal(startRound)} Round
      </button>
      <button
        type="button"
        disabled={busy || !data?.canEndSession}
        title={
          data?.canEndSession
            ? data.allStudentsPlaced
              ? "Every student has a project. End this session."
              : "End this session, clear the round schedule, and reset quotas to 0"
            : "Start a round before ending the session"
        }
        className="rounded-md bg-[#ef5b5b] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#e04848] disabled:cursor-not-allowed disabled:opacity-50"
        onClick={onEnd}
      >
        End Session
      </button>
    </div>
  );
}

function RoundTable({
  round,
  stages,
  started,
  canStart,
  showStart,
  busy,
  blockedReason,
  onStart,
}: {
  round: number;
  stages: Stage[];
  started: boolean;
  canStart: boolean;
  showStart: boolean;
  busy: boolean;
  blockedReason?: string;
  onStart: () => void;
}) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">{roundTitle(round)}</h2>
        {started ? <span className="text-xs font-medium uppercase text-teal-700">Started</span> : null}
        {canStart ? (
          <button
            type="button"
            disabled={busy}
            className="rounded-md bg-[#0e7490] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#155e75] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={onStart}
          >
            Start {ordinal(round)} Round
          </button>
        ) : showStart || blockedReason ? (
          <button
            type="button"
            disabled
            title={blockedReason}
            className="rounded-md bg-[#0e7490] px-3 py-1.5 text-sm font-medium text-white opacity-50"
          >
            Start {ordinal(round)} Round
          </button>
        ) : null}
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
            {stages.map((stage, index) => (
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
            ))}
          </tbody>
        </table>
      </ScrollTable>
    </section>
  );
}
