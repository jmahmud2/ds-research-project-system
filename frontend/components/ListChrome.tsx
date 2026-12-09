"use client";

import { Input } from "@/components/ui";

/** Capstone list search: right-aligned, labelled Search: */
export function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="mb-3 flex justify-end">
      <label className="flex min-w-0 w-full items-center gap-2 text-sm sm:w-auto">
        Search:
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 flex-1 sm:w-56" />
      </label>
    </div>
  );
}

export function ShowingLine({ count }: { count: number }) {
  return (
    <p className="mt-3 text-sm text-slate-400">
      Showing {count === 0 ? 0 : 1} to {count} of {count} entries
    </p>
  );
}

export function filterBySearch<T>(rows: T[], query: string, text: (row: T) => string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => text(row).toLowerCase().includes(needle));
}
