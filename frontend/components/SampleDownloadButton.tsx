"use client";

/** Sample spreadsheet menu on staff upload pages (CSV, Excel, OpenDocument). */
import { useEffect, useRef, useState } from "react";
import { downloadSpreadsheetSample, type SampleFormat } from "@/lib/spreadsheet";

const FORMATS: { id: SampleFormat; label: string }[] = [
  { id: "csv", label: "CSV" },
  { id: "xlsx", label: "Excel (.xlsx)" },
  { id: "xls", label: "Excel 97–2003 (.xls)" },
  { id: "ods", label: "OpenDocument (.ods)" },
];

export function SampleDownloadButton({
  csv,
  filename,
  disabled,
}: {
  csv: string;
  /** Filename without extension. */
  filename: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        className="text-sm text-[#0e7490] hover:underline disabled:opacity-50"
        onClick={() => setOpen((value) => !value)}
      >
        Download Sample
      </button>
      {open ? (
        <div className="absolute left-0 z-20 mt-1 w-56 overflow-hidden rounded-md border bg-white shadow">
          {FORMATS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
              onClick={() => {
                setOpen(false);
                void downloadSpreadsheetSample(csv, filename, item.id);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
