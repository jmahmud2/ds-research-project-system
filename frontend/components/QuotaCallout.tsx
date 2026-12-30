/** Remaining group quota on professor topic forms. */
export function QuotaCallout({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border border-amber-400 bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-950 dark:border-amber-300 dark:bg-amber-400/25 dark:text-amber-50">
      {children}
    </p>
  );
}
