"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Stage Management replaced the old Windows page. */
export default function WindowsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/staff/stages");
  }, [router]);
  return <p className="text-sm text-slate-500">Opening Stage Management…</p>;
}
