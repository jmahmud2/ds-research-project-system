"use client";

/** Leader applies the group to one visible topic. One waiting application at a time. */
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Me } from "@/lib/session";
import type { ProjectGroup, Topic } from "@/lib/types";

export default function ApplyPage() {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
      <ApplyInner />
    </Suspense>
  );
}

function ApplyInner() {
  const preset = useSearchParams().get("topic") ?? "";
  const [topics, setTopics] = useState<Topic[]>([]);
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<ProjectGroup | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [topicId, setTopicId] = useState(preset);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<{ topics: Topic[]; applicationsOpen?: boolean }>("/api/topics"),
      api<{ group: ProjectGroup | null }>("/api/groups/mine"),
      api<Me>("/api/auth/me"),
    ])
      .then(([topicData, groupData, session]) => {
        setTopics(topicData.topics);
        setOpen(Boolean(topicData.applicationsOpen));
        setGroup(groupData.group);
        setMe(session);
        setTopicId((current) => current || (topicData.topics[0] ? String(topicData.topics[0].id) : ""));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load topics"));
  }, []);

  const isLeader = Boolean(me && group && me.user.id === group.leader.id);

  return (
    <div className="max-w-xl space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">Apply</span>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">Apply</h1>
        <p className="mt-1 text-sm text-slate-600">
          Only the group leader can apply, and only to one topic at a time. If the application is rejected, the leader
          may apply to another topic.
        </p>
      </div>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {!open ? <p className="text-sm text-slate-600">Applications are closed.</p> : null}
      {open && !group ? <p className="text-sm text-slate-600">Form a group before you apply.</p> : null}
      {open && group && !isLeader ? (
        <p className="text-sm text-slate-600">Ask {group.leader.name} to submit the application.</p>
      ) : null}
      {open && isLeader ? (
        <form
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            setMessage("");
            try {
              await api("/api/applications", { method: "POST", body: JSON.stringify({ topicId: Number(topicId) }) });
              setMessage("Application submitted. The professor has been emailed.");
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "Could not apply");
            } finally {
              setBusy(false);
            }
          }}
        >
          <p className="text-sm text-slate-600">Applying as {group?.name}.</p>
          <label className="block text-sm">
            <span className="mb-1 block">Topic</span>
            <Select
              value={topicId}
              onChange={setTopicId}
              options={topics.map((topic) => ({
                value: String(topic.id),
                label: `${topic.title} (${topic.spotsLeft} left)`,
              }))}
            />
          </label>
          <Button type="submit" disabled={busy || !topicId}>
            Submit application
          </Button>
        </form>
      ) : null}
    </div>
  );
}
