"use client";

/** Upload previous-years CSV/Excel. Does not create accounts or change live users. */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileDropZone, StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { Button, Input } from "@/components/ui";
import { api } from "@/lib/api";
import { withBasePath } from "@/lib/basePath";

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
    if (next && !next.name.toLowerCase().endsWith(".csv")) {
      setError("Please choose a CSV file.");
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
      setError("Choose a CSV file first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const csv = await file.text();
      const result = await api<{ archive: { id: number; label: string }; created: number; errors: string[] }>(
        "/api/archives/import",
        { method: "POST", body: JSON.stringify({ label: label.trim(), csv }) },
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

  function downloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample-academic-year-projects.csv";
    a.click();
    URL.revokeObjectURL(url);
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
        Enter the academic year, then import that year&apos;s student projects from a CSV file. Include programme and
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
      <FileDropZone file={file} onFile={assignFile} busy={busy} />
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
        <button type="button" className="text-sm text-[#0e7490] hover:underline" onClick={downloadSample}>
          Download Sample CSV
        </button>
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
