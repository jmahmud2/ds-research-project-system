"use client";

import type { ReactNode } from "react";

/** Wide data tables keep every column. On a phone the table scrolls sideways. */
export function ScrollTable({ children }: { children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-xs text-slate-500 lg:hidden">Swipe sideways to see every column.</p>
      <div className="overflow-x-auto overscroll-x-contain rounded-lg border bg-white [-webkit-overflow-scrolling:touch]">
        {children}
      </div>
    </div>
  );
}

export const tableClass = "w-full text-left text-sm";
export const tableHeadClass =
  "bg-[#ecfeff] text-[11px] font-semibold uppercase tracking-wide text-slate-500";
