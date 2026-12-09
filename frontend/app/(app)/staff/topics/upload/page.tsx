"use client";

/** Staff bulk topic import. Owner EID must belong to a professor. */
import { useRef, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";

const SAMPLE_CSV = `ownereid,title,description,groupquota,remarks,visible
jmahmud,Hospital wait-time prediction,"Build a one-semester model of emergency-department wait times from public hospital statistics.",1,Groups should be comfortable with Python,hide
jmahmud,Topic models for course feedback,"Compare simple topic models on anonymised course comments.",1,,show
`;

export default function UploadTopicsPage() {
  const inputRef = useRef<HTMLInputElement>(null);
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
    if (!file) {
      setError("Choose a CSV file first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const csv = await file.text();
      const result = await api<{ created: number; errors: string[] }>("/api/topics/import", {
        method: "POST",
        body: JSON.stringify({ csv }),
      });
      const extra = result.errors.length ? ` ${result.errors.length} row(s) failed.` : "";
      setMessage(`${result.created} topic(s) imported.${extra}`);
      if (result.errors.length) setError(result.errors.join(" "));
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
    a.download = "sample-topics.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-5xl">
      <PageCrumb items={[{ href: "/staff/topics", label: "Topic Management" }, "Upload Topics"]} />
      <h1 className="text-2xl font-semibold">Upload Topics</h1>
      <p className="mb-5 mt-1 text-sm text-slate-600">
        This page empowers you to import multiple topics into the system using a CSV file. For your convenience, a
        sample file can be downloaded by clicking the link provided. Owner EID must belong to a professor. Visible may
        be show or hide.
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
      {message ? <p className="mt-3 text-sm text-emerald-700">{message}</p> : null}
    </div>
  );
}
