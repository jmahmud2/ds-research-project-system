"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { Button, Input } from "@/components/ui";
import { api } from "@/lib/api";

const SAMPLE_CSV = `eid,studentid,givennames,surname,groupname,projecttitle,supervisoreid,term,course,programme
wklam2,50000021,Wai Keung,LAM,Data Hawks,Predicting MTR crowding from public timetable and occupancy data,jmahmud,Sem B,DSC6002,MSDS
`;

export default function UploadAcademicYearPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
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
    if (next && inputRef.current) {
      const transfer = new DataTransfer();
      transfer.items.add(next);
      inputRef.current.files = transfer.files;
    }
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
      if (inputRef.current) inputRef.current.value = "";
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
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          assignFile(e.dataTransfer.files[0] ?? null);
        }}
        className={`flex min-h-[108px] items-center justify-center rounded-md border-2 border-dashed px-4 py-8 text-sm text-slate-600 ${
          dragging ? "border-[#0e7490] bg-teal-50" : "border-slate-300"
        }`}
      >
        <span className="mr-2">Drop your CSV file here OR</span>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => assignFile(e.target.files?.[0] ?? null)}
        />
        <Button type="button" onClick={() => inputRef.current?.click()}>
          Choose File
        </Button>
        <span className="ml-2 text-slate-500">{file ? file.name : "No file chosen"}</span>
      </div>
      <Button className="mt-4" disabled={busy} onClick={() => void upload()}>
        Upload
      </Button>
      <div className="mt-4">
        <button type="button" className="text-sm text-[#0e7490] hover:underline" onClick={downloadSample}>
          Download Sample CSV
        </button>
      </div>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mt-3 text-sm text-emerald-700">{message}</p> : null}
    </div>
  );
}
