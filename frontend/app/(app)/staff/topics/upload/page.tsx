"use client";

/** Staff bulk topic import. Owner EID must belong to a professor. */
import { useState } from "react";
import { FileDropZone, StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { withBasePath } from "@/lib/basePath";

const SAMPLE_CSV = `ownereid,programme,course,title,description,groupquota,remarks,visible
jmahmud,MSDS,DSC6002,Hospital wait-time prediction,"Build a one-semester model of emergency-department wait times from public hospital statistics.",1,Groups should be comfortable with Python,hide
jmahmud,MSAIFS,DSC6022,Topic models for course feedback,"Compare simple topic models on anonymised course comments.",1,,show
`;

export default function UploadTopicsPage() {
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
        sample file can be downloaded by clicking the link provided. Owner EID must belong to a professor. Programme and
        course are required and must match Programme Management. Visible may be show or hide. Staff can import topics at
        any time, even when the topic-entry stage is closed.
      </p>
      <FileDropZone file={file} onFile={assignFile} busy={busy} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy || !file} onClick={() => void upload()}>
          {busy ? "Uploading…" : "Upload"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => window.location.assign(withBasePath("/staff/topics"))}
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
