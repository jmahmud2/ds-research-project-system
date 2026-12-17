"use client";

/** Capstone Enter details: title and description are separate fields, then the leader applies. */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { ProjectGroup, Topic } from "@/lib/types";

export default function ApplyDetailsPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const topicId = Number(params.id);
  const me = useSession();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [group, setGroup] = useState<ProjectGroup | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [topicData, groupData] = await Promise.all([
          api<{ topic: Topic }>(`/api/topics/${topicId}`),
          api<{ group: ProjectGroup | null }>("/api/groups/mine"),
        ]);
        if (cancelled) return;
        setTopic(topicData.topic);
        setGroup(groupData.group);
        setOpen(true);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Cannot open this topic");
      }
    }
    if (topicId) void load();
    return () => {
      cancelled = true;
    };
  }, [topicId]);

  const isLeader = Boolean(me && group && me.user.id === group.leader.id);
  const ready = Boolean(group?.ready);
  const canApply = open && isLeader && ready && !busy;

  async function apply() {
    if (!topic) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/applications", { method: "POST", body: JSON.stringify({ topicId: topic.id }) });
      setMessage("Application submitted.");
      router.push("/student/applications");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not apply");
    } finally {
      setBusy(false);
    }
  }

  if (!topic && !error) {
    return <p className="text-sm text-slate-500">Loading…</p>;
  }

  return (
    <div className="max-w-5xl">
      <PageCrumb
        items={[
          { href: "/student/apply", label: "Choose topic" },
          "Enter details",
        ]}
      />
      <h1 className="text-2xl font-semibold">Enter details</h1>
      {topic ? (
        <dl className="mt-4 space-y-4 rounded-lg border border-slate-200 bg-white p-5 text-base text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Project title</dt>
            <dd className="mt-1 text-lg font-semibold leading-snug">{topic.title}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Description</dt>
            <dd className="mt-1 whitespace-pre-wrap leading-relaxed">{topic.description?.trim() || "—"}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Supervisor</dt>
            <dd className="mt-1 text-lg font-medium">{topic.owner.name}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Remaining Vacancy</dt>
            <dd className="mt-1">{topic.spotsLeft}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-slate-500 dark:text-slate-300">Remarks</dt>
            <dd className="mt-1 whitespace-pre-wrap leading-relaxed">{topic.remarks?.trim() || "—"}</dd>
          </div>
        </dl>
      ) : null}
      {error ? (
        <div className="mt-3">
          <StatusNote tone="err">{error}</StatusNote>
        </div>
      ) : null}
      {message ? (
        <div className="mt-3">
          <StatusNote tone="ok">{message}</StatusNote>
        </div>
      ) : null}
      {!group ? <p className="mt-3 text-sm text-slate-600">Form a group before you apply.</p> : null}
      {group && !isLeader ? (
        <p className="mt-3 text-sm text-slate-600">Ask {group.leader.name} to submit the application.</p>
      ) : null}
      {group && isLeader && !ready ? (
        <p className="mt-3 text-sm text-slate-600">Wait until every member accepts the invitation, then apply.</p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-2">
        {isLeader ? (
          <Button type="button" disabled={!canApply} onClick={() => void apply()}>
            {busy ? "Applying…" : "Apply"}
          </Button>
        ) : null}
        <Button type="button" variant="secondary" onClick={() => router.push("/student/apply")}>
          Back
        </Button>
        <Link className="self-center text-sm text-[#0e7490] underline" href="/student/topics">
          All topics
        </Link>
      </div>
    </div>
  );
}
