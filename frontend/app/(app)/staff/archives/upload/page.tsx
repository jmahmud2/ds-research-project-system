"use client";

/** Upload previous-years spreadsheets. Does not create accounts or change live users. */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileDropZone, StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { SampleDownloadButton } from "@/components/SampleDownloadButton";
import { Button, Input } from "@/components/ui";
import { api } from "@/lib/api";
import { withBasePath } from "@/lib/basePath";
import { isSpreadsheetFile, SPREADSHEET_ACCEPT, SPREADSHEET_HINT } from "@/lib/spreadsheet";

const SAMPLE_CSV = `eid,studentid,givennames,surname,groupname,projecttitle,supervisoreid,term,course,programme
wklam2,50000021,Wai Keung,LAM,Data Hawks,Predicting MTR crowding from public timetable and occupancy data,jmahmud,Sem B,DSC6002,MSDS
`;

export default function UploadAcademicYearPage() {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function assignFile(next: File | null) {
    if (next && !isSpreadsheetFile(next.name)) {
      setError("Please choose a CSV, TSV, Excel (.xls / .xlsx), or OpenDocument (.ods) file.");
      setFile(null);
      return;
    }
    setError("");
    setMessage("");
    setFile(next);
  }

  async function upload() {
    if (!label.trim()) {
      setError("Enter the academic year.");
      return;
    }
    if (!file) {
      setError("Choose a spreadsheet file first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("label", label.trim());
      body.set("file", file);
      const result = await api<{ archive: { id: number; label: string }; created: number; errors: string[] }>(
        "/api/archives/import",
        { method: "POST", body },
      );
      const extra = result.errors.length ? ` ${result.errors.length} row(s) failed.` : "";
      setMessage(`${result.created} project row(s) imported for ${result.archive.label}.${extra}`);
      if (result.errors.length) setError(result.errors.join(" "));
      setFile(null);
      if (!result.errors.length) router.push(`/staff/archives/${result.archive.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-5xl">
      <PageCrumb
        items={[
          { href: "/staff/archives", label: "Academic Year Management" },
          "Upload Academic Year",
        ]}
      />
      <h1 className="text-2xl font-semibold">Upload Academic Year</h1>
      <p className="mb-5 mt-1 text-sm text-slate-600">
        Enter the academic year, then import that year&apos;s student projects from a CSV, TSV, Excel (.xls / .xlsx), or OpenDocument (.ods) file. Include programme and
        course. Term must be Sem B or Summer.
      </p>
      <label className="mb-4 block text-sm">
        <span className="mb-1 block text-slate-700">Academic Year</span>
        <Input
          required
          placeholder="2025 - 2026"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="max-w-sm"
        />
      </label>
      <FileDropZone file={file} onFile={assignFile} busy={busy} accept={SPREADSHEET_ACCEPT} hint={SPREADSHEET_HINT} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy || !file} onClick={() => void upload()}>
          {busy ? "Uploading…" : "Upload"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => window.location.assign(withBasePath("/staff/archives"))}
        >
          Cancel
        </Button>
      </div>
      <div className="mt-4">
        <SampleDownloadButton csv={SAMPLE_CSV} filename="sample-academic-year-projects" disabled={busy} />
      </div>
      {error ? (
        <div className="mt-3">
          <StatusNote tone="err">{error}</StatusNote>
        </div>
      ) : null}
      {message ? (
        <div className="mt-3">
          <StatusNote tone="ok">{message}</StatusNote>
        </div>
      ) : null}
    </div>
  );
}
