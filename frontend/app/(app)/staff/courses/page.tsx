"use client";

/** Course codes now live on Programme Management. */
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CourseManagementRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/staff/programmes");
  }, [router]);
  return <p className="text-slate-500">Course codes are on Programme Management…</p>;
}
