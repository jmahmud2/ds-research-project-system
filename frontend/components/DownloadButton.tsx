"use client";

/** CSV / XLSX split button used on staff list screens. */
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { download } from "@/lib/api";

type FileTarget = { path: string; filename: string };

export function DownloadButton({
  label = "Download",
  csv,
  xlsx,
}: {
  label?: string;
  csv: FileTarget;
  xlsx: FileTarget;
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
    <div ref={ref} className="relative">
      <Button type="button" onClick={() => setOpen((value) => !value)}>
        {label}
      </Button>
      {open ? (
        <div className="absolute left-0 z-20 mt-1 w-40 overflow-hidden rounded-md border bg-white shadow">
          <button
            type="button"
            className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
            onClick={() => {
              setOpen(false);
              void download(csv.path, csv.filename).catch(() => undefined);
            }}
          >
            CSV
          </button>
          <button
            type="button"
            className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
            onClick={() => {
              setOpen(false);
              void download(xlsx.path, xlsx.filename).catch(() => undefined);
            }}
          >
            Excel
          </button>
        </div>
      ) : null}
    </div>
  );
}
