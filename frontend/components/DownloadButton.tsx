"use client";

/** Spreadsheet download menu used on staff and professor list screens. */
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { download } from "@/lib/api";

const FORMATS = [
  { id: "csv", label: "CSV" },
  { id: "xlsx", label: "Excel (.xlsx)" },
  { id: "xls", label: "Excel 97–2003 (.xls)" },
  { id: "ods", label: "OpenDocument (.ods)" },
] as const;

export function DownloadButton({
  label = "Download",
  path,
  filename,
}: {
  label?: string;
  /** Export URL without `format`, e.g. `/api/users/export` or `/api/email/logs/export?search=x`. */
  path: string;
  /** Filename without extension. */
  filename: string;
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

  function href(format: string) {
    const join = path.includes("?") ? (path.endsWith("&") || path.endsWith("?") ? "" : "&") : "?";
    return `${path}${join}format=${format}`;
  }

  return (
    <div ref={ref} className="relative">
      <Button type="button" onClick={() => setOpen((value) => !value)}>
        {label}
      </Button>
      {open ? (
        <div className="absolute left-0 z-20 mt-1 w-56 overflow-hidden rounded-md border bg-white shadow">
          {FORMATS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
              onClick={() => {
                setOpen(false);
                void download(href(item.id), `${filename}.${item.id}`).catch(() => undefined);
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
