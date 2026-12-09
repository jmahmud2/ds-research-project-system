"use client";

/** Bulk user import. Duplicate EIDs are reported per row and skipped. */
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";

const SAMPLE_CSV = `eid,studentid,givennames,surname,email,role,department,password,programme,course
mlwong8,50000001,Mei Ling,WONG,mlwong8@example.edu,student,,,MSDS,DSC6002
mli29,50000006,Mei,LI,mli29@example.edu,student,,,MSAIFS,DSC6022
`;

export default function UploadUsersPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [rowErrors, setRowErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  function assignFile(next: File | null) {
    if (next && !next.name.toLowerCase().endsWith(".csv")) {
      setError("Please choose a CSV file.");
      setFile(null);
      return;
    }
    setError("");
    setMessage("");
    setRowErrors([]);
    setFile(next);
    if (next && inputRef.current) {
      const transfer = new DataTransfer();
      transfer.items.add(next);
      inputRef.current.files = transfer.files;
    }
  }

  async function upload() {
    if (!file) {
      setError("Choose a CSV file first.");
      return;
    }
    setBusy(true);
    setError("");
    setRowErrors([]);
    try {
      const body = new FormData();
      body.set("file", file);
      const result = await api<{ created: number; errors?: string[]; failed?: { eid: string; reason: string }[] }>(
        "/api/users/import",
        { method: "POST", body },
      );
      const failed = result.failed?.length ?? result.errors?.length ?? 0;
      const created = typeof result.created === "number" ? result.created : 0;
      setMessage(`${created} user(s) imported.${failed ? ` ${failed} row(s) failed.` : ""}`);
      if (result.errors?.length) setRowErrors(result.errors);
      else if (result.failed?.length) setRowErrors(result.failed.map((row) => `${row.eid}: ${row.reason}`));
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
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
    a.download = "sample-users.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-5xl">
      <nav className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium text-slate-800">DS Research Project System</span>
        <span className="text-slate-300">|</span>
        <Link href="/staff/users" className="text-[#0e7490]">
          User Management
        </Link>
        <span className="text-slate-400">&gt;</span>
        <span className="text-[#0e7490]">Upload Users</span>
      </nav>
      <h1 className="text-2xl font-semibold">Upload Users</h1>
      <p className="mb-5 mt-1 text-sm text-slate-600">
        Import students from a CSV file. Columns: EID, Student ID, Given names, Surname, email, role, department, programme, course.
        Department is only for professors and must match Participating Departments (Data Science if blank). Programme must match Programme Management. Course must match Course Management (DSC6002 or DSC6022). Leave password unused. The default is the Student ID for students and the EID for staff and professors. Each new account is emailed login details automatically.
      </p>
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
      {rowErrors.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-600">
          {rowErrors.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      {message ? <p className="mt-3 text-sm text-emerald-700">{message}</p> : null}
    </div>
  );
}
