"use client";

/** Staff bulk topic import. Owner EID must belong to a professor. */
import { useState } from "react";
import { FileDropZone, StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { SampleDownloadButton } from "@/components/SampleDownloadButton";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { withBasePath } from "@/lib/basePath";
import { isSpreadsheetFile, SPREADSHEET_ACCEPT, SPREADSHEET_HINT } from "@/lib/spreadsheet";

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
    if (!file) {
      setError("Choose a spreadsheet file first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("file", file);
      const result = await api<{ created: number; errors: string[] }>("/api/topics/import", {
        method: "POST",
        body,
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

  return (
    <div className="max-w-5xl">
      <PageCrumb items={[{ href: "/staff/topics", label: "Topic Management" }, "Upload Topics"]} />
      <h1 className="text-2xl font-semibold">Upload Topics</h1>
      <p className="mb-5 mt-1 text-sm text-slate-600">
        This page empowers you to import multiple topics into the system using a CSV, TSV, Excel (.xls / .xlsx), or OpenDocument (.ods) file. For your convenience, a
        sample file can be downloaded by clicking the link provided. Owner EID must belong to a professor. Programme and
        course are required and must match Programme Management. Visible may be show or hide. Staff can import topics at
        any time, even when the topic-entry stage is closed.
      </p>
      <FileDropZone file={file} onFile={assignFile} busy={busy} accept={SPREADSHEET_ACCEPT} hint={SPREADSHEET_HINT} />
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
        <SampleDownloadButton csv={SAMPLE_CSV} filename="sample-topics" disabled={busy} />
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
