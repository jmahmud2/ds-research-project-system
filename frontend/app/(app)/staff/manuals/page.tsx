"use client";

/** Staff User Manual Management. Preview the stored PDF or a replacement file before it is saved. */
import { useEffect, useRef, useState } from "react";
import { ScrollTable } from "@/components/ScrollTable";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";

type ManualRow = {
  audience: "staff" | "professor" | "student";
  label: string;
  originalName: string | null;
  sizeBytes: number | null;
  uploadedAt: string | null;
  downloadName: string;
};

type Preview =
  | { kind: "current"; audience: ManualRow["audience"]; label: string; url: string; filename: string }
  | { kind: "replace"; audience: ManualRow["audience"]; label: string; url: string; file: File };

function formatSize(bytes: number | null) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseWhen(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function formatDate(value: string | null) {
  const date = parseWhen(value);
  if (!date) return "—";
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function formatTime(value: string | null) {
  const date = parseWhen(value);
  if (!date) return "—";
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export default function UserManualsPage() {
  const [rows, setRows] = useState<ManualRow[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string>("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function load() {
    setRows(await api<ManualRow[]>("/api/manuals"));
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load manuals"));
  }, []);

  useEffect(() => {
    if (!preview) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePreview();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  function closePreview() {
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
    Object.values(inputs.current).forEach((input) => {
      if (input) input.value = "";
    });
  }

  async function openStored(row: ManualRow) {
    setBusy(row.audience);
    setError("");
    setMessage("");
    try {
      const blob = await api<Blob>(`/api/manuals/${row.audience}`);
      const url = URL.createObjectURL(blob);
      setPreview({
        kind: "current",
        audience: row.audience,
        label: row.label,
        url,
        filename: row.downloadName,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the PDF");
    } finally {
      setBusy("");
    }
  }

  function openReplacement(row: ManualRow, file: File) {
    setError("");
    setMessage("");
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Upload a PDF file.");
      const input = inputs.current[row.audience];
      if (input) input.value = "";
      return;
    }
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return {
        kind: "replace",
        audience: row.audience,
        label: row.label,
        url: URL.createObjectURL(file),
        file,
      };
    });
  }

  async function confirmReplace() {
    if (!preview || preview.kind !== "replace") return;
    const { audience, file } = preview;
    setBusy(audience);
    setError("");
    setMessage("");
    try {
      await api(`/api/manuals/${audience}`, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf", "X-Filename": encodeURIComponent(file.name) },
        body: file,
      });
      await load();
      setMessage(`${file.name} is now the ${audience} user manual. It will be attached to emails for that role.`);
      closePreview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy("");
    }
  }

  function savePreviewFile() {
    if (!preview) return;
    const filename = preview.kind === "current" ? preview.filename : preview.file.name;
    const a = document.createElement("a");
    a.href = preview.url;
    a.download = filename;
    a.click();
  }

  return (
    <div className="w-full min-w-0">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">User Manual Management</span>
      </p>
      <h1 className="mt-1 text-2xl font-semibold">User Manual Management</h1>
      <p className="mt-1 text-sm text-slate-600">
        Upload or replace the Staff, Professor, and Student PDF manuals. Download opens a preview of the stored file.
        Replace lets you check the new PDF before it is saved. Stock emails attach the file for that recipient’s role.
      </p>
      {message ? <p className="mt-3 text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4">
        <ScrollTable>
          <table className="w-full text-left text-sm">
            <thead className="bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Current file</th>
                <th className="px-3 py-3">Size</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Time</th>
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.audience} className="border-t border-slate-100">
                  <td className="whitespace-nowrap px-3 py-3 font-medium">{row.label}</td>
                  <td className="whitespace-nowrap px-3 py-3">{row.originalName ?? "Not uploaded yet"}</td>
                  <td className="whitespace-nowrap px-3 py-3">{formatSize(row.sizeBytes)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{formatDate(row.uploadedAt)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{formatTime(row.uploadedAt)}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="flex flex-nowrap items-center gap-2">
                      <Button
                        variant="secondary"
                        className="px-3 py-1.5"
                        disabled={!row.originalName || busy === row.audience}
                        onClick={() => void openStored(row)}
                      >
                        Download
                      </Button>
                      <input
                        ref={(el) => {
                          inputs.current[row.audience] = el;
                        }}
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) openReplacement(row, file);
                        }}
                      />
                      <Button
                        className="px-3 py-1.5"
                        disabled={busy === row.audience}
                        onClick={() => inputs.current[row.audience]?.click()}
                      >
                        {row.originalName ? "Replace" : "Upload"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollTable>
      </div>

      {preview ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-preview-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePreview();
          }}
        >
          <div className="flex h-[90vh] max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <h2 id="manual-preview-title" className="text-lg font-semibold text-slate-800">
                  {preview.kind === "replace"
                    ? `Preview replacement — ${preview.label}`
                    : `Preview — ${preview.label} user manual`}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {preview.kind === "replace"
                    ? `${preview.file.name} (${formatSize(preview.file.size)}). Check the pages, then replace the stored file.`
                    : "This is the file currently stored. You can download it from here."}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {preview.kind === "current" ? (
                  <>
                    <Button variant="secondary" className="px-3 py-1.5" onClick={savePreviewFile}>
                      Download
                    </Button>
                    <Button className="px-3 py-1.5" onClick={closePreview}>
                      Close
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="secondary" className="px-3 py-1.5" onClick={closePreview}>
                      Cancel
                    </Button>
                    <Button
                      className="px-3 py-1.5"
                      disabled={busy === preview.audience}
                      onClick={() => void confirmReplace()}
                    >
                      {rows.find((row) => row.audience === preview.audience)?.originalName
                        ? "Replace with this file"
                        : "Upload this file"}
                    </Button>
                  </>
                )}
              </div>
            </div>
            <iframe
              src={`${preview.url}#toolbar=0&navpanes=0&scrollbar=0`}
              title={`${preview.label} user manual preview`}
              className="min-h-0 w-full flex-1 bg-slate-100"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
