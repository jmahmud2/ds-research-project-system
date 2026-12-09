import Link from "next/link";

/** Same breadcrumb chrome as Capstone Stage Management: system name, pipe, teal current page. */
export const SYSTEM_NAME = "DS Research Project System";

export function PageCrumb({
  items,
}: {
  items: Array<string | { href: string; label: string }>;
}) {
  return (
    <nav className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium text-slate-800">{SYSTEM_NAME}</span>
      {items.map((item, index) => (
        <span key={index} className="inline-flex flex-wrap items-center gap-2">
          <span className={index === 0 ? "text-slate-300" : "text-slate-400"}>{index === 0 ? "|" : ">"}</span>
          {typeof item === "string" ? (
            <span className="text-[#0e7490]">{item}</span>
          ) : (
            <Link href={item.href} className="text-[#0e7490]">
              {item.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

export function PageCopyright() {
  return (
    <p className="mt-16 text-xs text-slate-400">COPYRIGHT © 2026 DS Research Project System , All rights Reserved</p>
  );
}
