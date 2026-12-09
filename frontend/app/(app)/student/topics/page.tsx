"use client";

/** Visible faculty topics. Shown while applications are open. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { StudentTopicTable } from "@/components/StudentTopicTable";
import { api } from "@/lib/api";
import type { Topic } from "@/lib/types";

export default function StudentTopicsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Topic[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ topics: Topic[]; applicationsOpen?: boolean }>("/api/topics")
      .then((data) => {
        setRows(data.topics);
        setOpen(Boolean(data.applicationsOpen));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load topics"));
  }, []);

  return (
    <div>
      <PageCrumb items={["Topics"]} />
      <h1 className="text-2xl font-semibold">Topics</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        {open
          ? "Faculty topics you can apply to. Your group leader submits one waiting application."
          : "Applications are closed, so topics are hidden. You can still open My Applications."}
      </p>
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}
      <StudentTopicTable
        rows={open ? rows : []}
        actionLabel="Select"
        onAction={() => router.push("/student/apply")}
      />
    </div>
  );
}
