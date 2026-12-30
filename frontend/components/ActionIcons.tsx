"use client";

/** Teal icon buttons used on staff tables (edit, delete, view). */
import Link from "next/link";

const btn =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0e7490] text-white hover:bg-[#155e75]";

export function EditIconButton({ onClick, href }: { onClick?: () => void; href?: string }) {
  const icon = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
  if (href) {
    return (
      <Link href={href} className={btn} title="Edit">
        {icon}
      </Link>
    );
  }
  return (
    <button type="button" className={btn} title="Edit" onClick={onClick}>
      {icon}
    </button>
  );
}

export function ViewIconButton({ href }: { href: string }) {
  return (
    <Link href={href} title="View" className={btn}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </Link>
  );
}

export function ViewMembersButton({ href }: { href: string }) {
  return (
    <Link
      href={href}
      title="View Members"
      className="inline-flex items-center gap-1.5 rounded-md bg-[#0e7490] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#155e75]"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
      View Members
    </Link>
  );
}

export function MailIconButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" title="Send email" onClick={onClick} className={btn}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 7 9-7" />
      </svg>
    </button>
  );
}

export function DeleteIconButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      title="Delete"
      onClick={onClick}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ef5b5b] text-white hover:bg-[#e04848]"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
      </svg>
    </button>
  );
}
