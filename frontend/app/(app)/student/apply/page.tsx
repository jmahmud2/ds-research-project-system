"use client";

/** Leader chooses a topic from the Capstone-style catalogue, then opens Enter details. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { QuotaCallout } from "@/components/QuotaCallout";
import { StudentTopicTable } from "@/components/StudentTopicTable";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { ProjectGroup, Topic } from "@/lib/types";

export default function ApplyPage() {
  const router = useRouter();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<ProjectGroup | null>(null);
  const me = useSession();
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api<{ topics: Topic[]; applicationsOpen?: boolean }>("/api/topics"),
      api<{ group: ProjectGroup | null }>("/api/groups/mine"),
    ])
      .then(([topicData, groupData]) => {
        setTopics(topicData.topics);
        setOpen(Boolean(topicData.applicationsOpen));
        setGroup(groupData.group);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load topics"));
  }, []);

  const isLeader = Boolean(me && group && me.user.id === group.leader.id);
  const ready = Boolean(group?.ready);
  const visible = open && isLeader && ready ? topics : [];

  return (
    <div className="w-full min-w-0">
      <PageCrumb items={["Choose topic"]} />
      <h1 className="text-2xl font-semibold">Choose topic</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        Only the group leader can apply, and only to one live topic in this round for your programme (MSDS or MSAIFS). If
        a professor rejects you, apply immediately to another topic in this round. The rejected topic stays hidden.
        {group ? ` Applying as ${group.groupNumber ? `${group.groupNumber} · ` : ""}${group.name}.` : ""}
        {group && !group.ready ? " Every member must accept the invitation first." : ""}
      </p>
      <div className="mb-4">
        <QuotaCallout>
          A topic that rejected your group stays hidden. You may apply to another topic in this round.
        </QuotaCallout>
      </div>
      {error ? (
        <div className="mb-3">
          <StatusNote tone="err">{error}</StatusNote>
        </div>
      ) : null}
      {!open ? <p className="mb-3 text-sm text-slate-600">Applications are closed.</p> : null}
      {open && !group ? <p className="mb-3 text-sm text-slate-600">Form a group before you apply.</p> : null}
      {open && group && isLeader && !ready ? (
        <p className="mb-3 text-sm text-slate-600">Wait until every member accepts the invitation, then apply.</p>
      ) : null}
      {open && group && !isLeader ? (
        <p className="mb-3 text-sm text-slate-600">Ask {group.leader.name} to submit the application.</p>
      ) : null}
      <StudentTopicTable
        rows={visible}
        actionLabel="Select"
        onAction={(topic) => router.push(`/student/apply/${topic.id}`)}
      />
    </div>
  );
}
