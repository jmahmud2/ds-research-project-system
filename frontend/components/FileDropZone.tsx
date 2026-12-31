"use client";

/** Spreadsheet drop target. Teal dashed border so it stays visible in dark theme. */
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui";

export function FileDropZone({
  file,
  onFile,
  busy,
  accept = ".csv,text/csv",
  hint = "Drop your CSV file here OR",
}: {
  file: File | null;
  onFile: (file: File | null) => void;
  busy?: boolean;
  accept?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        onFile(e.dataTransfer.files[0] ?? null);
      }}
      className={`flex min-h-[120px] flex-wrap items-center justify-center gap-2 rounded-md border-2 border-dashed bg-white px-4 py-8 text-sm text-slate-700 ${
        dragging ? "border-[#0e7490] bg-teal-50" : "border-[#0e7490]/70"
      }`}
    >
      <span>{hint}</span>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      <Button type="button" disabled={busy} onClick={() => inputRef.current?.click()}>
        Choose File
      </Button>
      <span className="font-medium text-slate-800">{file ? file.name : "No file chosen"}</span>
    </div>
  );
}

export function StatusNote({
  tone,
  children,
}: {
  tone: "ok" | "err";
  children: ReactNode;
}) {
  if (tone === "err") {
    return (
      <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{children}</p>
    );
  }
  return (
    <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{children}</p>
  );
}
