"use client";

/** Visible faculty topics while applications are open. Same catalogue layout as Capstone Choose topic. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { QuotaCallout } from "@/components/QuotaCallout";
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
    <div className="w-full min-w-0">
      <PageCrumb items={["Topics"]} />
      <h1 className="text-2xl font-semibold">Choose topic</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        {open
          ? "Only topics for your programme (MSDS or MSAIFS) with remaining vacancy are shown. Your group may apply to one topic in this round. Select a row to read the description."
          : "Applications are closed, so topics are hidden. You can still open My Applications."}
      </p>
      <div className="mt-3">
        <QuotaCallout>
          A topic application rejected in a previous round will not be visible in the current round.
        </QuotaCallout>
      </div>
      {error ? (
        <div className="mb-3">
          <StatusNote tone="err">{error}</StatusNote>
        </div>
      ) : null}
      <StudentTopicTable
        rows={open ? rows : []}
        actionLabel="Select"
        onAction={(topic) => router.push(`/student/apply/${topic.id}`)}
      />
    </div>
  );
}
