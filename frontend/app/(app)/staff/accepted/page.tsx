"use client";

/** Staff accepted groups, matching Capstone Students Projects: notify, download, unassigned leftover. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { PageCrumb } from "@/components/PageChrome";
import { DownloadButton } from "@/components/DownloadButton";
import { SelectVisibleButton } from "@/components/SelectVisibleButton";
import { useConfirm } from "@/components/ConfirmModal";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function AcceptedGroupsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Application[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { confirm, dialog } = useConfirm();

  async function load() {
    const accepted = await api<{ applications: Application[] }>("/api/applications/accepted-all");
    setRows(accepted.applications);
    setSelected([]);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load accepted groups"));
  }, []);

  const allChecked = rows.length > 0 && rows.every((row) => selected.includes(row.id));

  return (
    <div className="space-y-4">
      <PageCrumb items={["Accepted Groups"]} />
      <h1 className="text-2xl font-semibold">Accepted Groups</h1>
      <p className="mt-1 text-sm text-slate-600">
        This page shows all the student groups that have been accepted by a supervisor.
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>
          <span className="font-medium">Send Email to Students and Professors:</span> Extra send of placement mail.
          Students are also emailed automatically the day after the professor accept/reject end date.
        </li>
        <li>
          <span className="font-medium">Download:</span> A CSV, Excel, or OpenDocument file can be obtained by clicking the Download
          button.
        </li>
        <li>
          <span className="font-medium">Group Number:</span> Type the official number for a group, then leave the
          box (or press Enter) to save. Numbers must be unique on that course.
        </li>
        <li>
          <span className="font-medium">View Unassigned Students:</span> Review students without an accepted group.
          Staff can notify them or record a leftover placement.
        </li>
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <SelectVisibleButton
          count={rows.length}
          allChecked={allChecked}
          onToggle={() => setSelected(allChecked ? [] : rows.map((row) => row.id))}
        />
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMessage("");
            setError("");
            try {
              const result = await api<{ students: number; teachers: number }>("/api/applications/notify-results", {
                method: "POST",
              });
              setMessage(`Notified ${result.students} student(s) and ${result.teachers} professor(s).`);
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "Could not send emails");
            } finally {
              setBusy(false);
            }
          }}
        >
          Send Email to Students and Professors
        </Button>
        <DownloadButton label="Download" path="/api/applications/accepted-all/export" filename="accepted-groups" />
        <Button onClick={() => router.push("/staff/accepted/unassigned")}>View Unassigned Students</Button>
        <Button
          variant="danger"
          className="bg-[#ef5b5b] hover:bg-[#e04848]"
          disabled={busy}
          onClick={async () => {
            if (selected.length === 0) {
              setError("Select at least one accepted group.");
              return;
            }
            if (
              !(await confirm(`Delete ${selected.length} accepted group(s)? Those students become unassigned again.`, {
                title: "Delete accepted groups?",
                confirmLabel: "Delete",
                confirmVariant: "danger",
              }))
            )
              return;
            setBusy(true);
            setError("");
            setMessage("");
            try {
              await api("/api/applications/delete", { method: "POST", body: JSON.stringify({ ids: selected }) });
              await load();
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "Could not delete the selected groups");
            } finally {
              setBusy(false);
            }
          }}
        >
          Delete
        </Button>
      </div>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ApplicationTable
        rows={rows}
        membersHref={(row) => `/staff/accepted/${row.id}/members`}
        selected={selected}
        onSelectedChange={setSelected}
        onGroupNumberSaved={(groupId, groupNumber) =>
          setRows((current) =>
            current.map((row) => (row.group.id === groupId ? { ...row, group: { ...row.group, groupNumber } } : row)),
          )
        }
      />
      {dialog}
    </div>
  );
}
