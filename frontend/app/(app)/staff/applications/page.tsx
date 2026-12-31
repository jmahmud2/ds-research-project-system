"use client";

/** Staff list of every group application. Download and delete match Capstone Students Choices. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { PageCrumb } from "@/components/PageChrome";
import { DownloadButton } from "@/components/DownloadButton";
import { SelectVisibleButton } from "@/components/SelectVisibleButton";
import { useConfirm } from "@/components/ConfirmModal";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function StaffApplicationsPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { confirm, dialog } = useConfirm();

  async function load() {
    const data = await api<{ applications: Application[] }>("/api/applications/staff");
    setRows(data.applications);
    setSelected([]);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load applications"));
  }, []);

  const allChecked = rows.length > 0 && rows.every((row) => selected.includes(row.id));

  return (
    <div className="space-y-4">
      <PageCrumb items={["Applications"]} />
      <h1 className="text-2xl font-semibold">Applications</h1>
      <p className="mt-1 text-sm text-slate-600">
        Every group application this term, including waiting, accepted, rejected, and withdrawn.
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>
          <span className="font-medium">Download:</span> A CSV, Excel, or OpenDocument file can be obtained by clicking the Download
          button.
        </li>
        <li>
          <span className="font-medium">Group Number:</span> Type the official number for a group, then leave the
          box (or press Enter) to save. Numbers must be unique on that course.
        </li>
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <SelectVisibleButton
          count={rows.length}
          allChecked={allChecked}
          onToggle={() => setSelected(allChecked ? [] : rows.map((row) => row.id))}
        />
        <DownloadButton label="Download" path="/api/applications/staff/export" filename="applications" />
        <Button
          variant="danger"
          className="bg-[#ef5b5b] hover:bg-[#e04848]"
          disabled={busy}
          onClick={async () => {
            if (selected.length === 0) {
              setError("Select at least one application.");
              return;
            }
            if (
              !(await confirm(`Delete ${selected.length} application(s)?`, {
                title: "Delete applications?",
                confirmLabel: "Delete",
                confirmVariant: "danger",
              }))
            )
              return;
            setBusy(true);
            setError("");
            try {
              await api("/api/applications/delete", { method: "POST", body: JSON.stringify({ ids: selected }) });
              await load();
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "Could not delete the selected applications");
            } finally {
              setBusy(false);
            }
          }}
        >
          Delete
        </Button>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ApplicationTable
        rows={rows}
        membersHref={(row) => `/staff/applications/${row.id}/members`}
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
