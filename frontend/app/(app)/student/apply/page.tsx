"use client";

/** Leader applies the group to one visible topic. One waiting application at a time. */
import { useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { StudentTopicTable } from "@/components/StudentTopicTable";
import { api, ApiError } from "@/lib/api";
import type { Me } from "@/lib/session";
import type { ProjectGroup, Topic } from "@/lib/types";

export default function ApplyPage() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<ProjectGroup | null>(null);
  const [me, setMe] = useState<Me | null>(null);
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
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load topics"));
  }, []);

  const isLeader = Boolean(me && group && me.user.id === group.leader.id);
  const ready = Boolean(group?.ready);
  const visible = open && isLeader && ready ? topics : [];

  async function applyTo(topic: Topic) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/applications", { method: "POST", body: JSON.stringify({ topicId: topic.id }) });
      setMessage(`Application submitted for ${topic.title}. The professor has been emailed.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not apply");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageCrumb items={["Apply"]} />
      <h1 className="text-2xl font-semibold">Apply</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        Only the group leader can apply, and only to one topic at a time. If the application is rejected, the leader
        may apply to another topic.
        {group ? ` Applying as ${group.name}.` : ""}
        {group && !group.ready ? " Every member must accept the invitation first." : ""}
      </p>
      {message ? <p className="mb-3 text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}
      {!open ? <p className="mb-3 text-sm text-slate-600">Applications are closed.</p> : null}
      {open && !group ? <p className="mb-3 text-sm text-slate-600">Form a group before you apply.</p> : null}
      {open && group && isLeader && !ready ? (
        <p className="mb-3 text-sm text-slate-600">Wait until every member accepts the invitation, then apply.</p>
      ) : null}
      {open && group && !isLeader ? (
        <p className="mb-3 text-sm text-slate-600">Ask {group.leader.name} to submit the application.</p>
      ) : null}
      <StudentTopicTable rows={visible} actionLabel="Select" onAction={(topic) => void applyTo(topic)} disabled={busy} />
    </div>
  );
}
