"use client";

/** Staff leftover placement: unplaced group onto a topic. The professor is not emailed. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { Button, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { ProjectGroup, Topic } from "@/lib/types";

export default function AssignLeftoverPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<ProjectGroup[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [groupId, setGroupId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<{ groups: ProjectGroup[] }>("/api/groups/unplaced"),
      api<{ topics: Topic[] }>("/api/topics"),
    ])
      .then(([unplaced, topicRows]) => {
        setGroups(unplaced.groups);
        setTopics(topicRows.topics);
        setGroupId(unplaced.groups[0] ? String(unplaced.groups[0].id) : "");
        setTopicId(topicRows.topics[0] ? String(topicRows.topics[0].id) : "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load leftover placement"));
  }, []);

  const selectedGroup = groups.find((group) => String(group.id) === groupId);
  const matchingTopics = useMemo(
    () =>
      selectedGroup
        ? topics.filter(
            (topic) => topic.programme === selectedGroup.programme && topic.course === selectedGroup.course,
          )
        : topics,
    [topics, selectedGroup],
  );

  useEffect(() => {
    if (!matchingTopics.some((topic) => String(topic.id) === topicId)) {
      setTopicId(matchingTopics[0] ? String(matchingTopics[0].id) : "");
    }
  }, [matchingTopics, topicId]);

  return (
    <div className="max-w-5xl">
      <PageCrumb
        items={[
          { href: "/staff/accepted", label: "Accepted Groups" },
          { href: "/staff/accepted/unassigned", label: "View Unassigned Students" },
          "Assign Group to Topic",
        ]}
      />
      <h1 className="text-2xl font-semibold">Assign Group to Topic</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">
        Record a leftover placement for a group that is not yet accepted. Only topics for that group’s programme and
        course are listed. Topic and supervision quotas still apply. The professor is not emailed. Students in the group
        are emailed.
      </p>
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!groupId || !topicId) {
            setError("Choose a group and a topic.");
            return;
          }
          setBusy(true);
          setError("");
          try {
            await api("/api/applications/staff", {
              method: "POST",
              body: JSON.stringify({ groupId: Number(groupId), topicId: Number(topicId) }),
            });
            router.push("/staff/accepted");
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not record the placement");
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Group Not Yet Placed:</span>
          <Select
            value={groupId}
            onChange={setGroupId}
            options={
              groups.length
                ? groups.map((group) => ({
                    value: String(group.id),
                    label: `${group.groupNumber ? `${group.groupNumber} · ` : ""}${group.name} (${group.programme} · ${group.course})`,
                  }))
                : [{ value: "", label: "No group waiting" }]
            }
            className="min-w-56"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Topic:</span>
          <Select
            value={topicId}
            onChange={setTopicId}
            options={
              matchingTopics.length
                ? matchingTopics.map((topic) => ({
                    value: String(topic.id),
                    label: `${topic.title} (${topic.programme} · ${topic.course})`,
                  }))
                : [{ value: "", label: "No matching topics for this programme" }]
            }
            className="min-w-56"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || !groups.length || !matchingTopics.length}>
            Record Placement
          </Button>
          <Button type="button" variant="secondary" onClick={() => router.push("/staff/accepted/unassigned")}>
            Cancel
          </Button>
        </div>
      </form>
      <p className="mt-6 text-sm">
        <Link href="/staff/accepted/unassigned" className="text-[#0e7490]">
          Back to unassigned students
        </Link>
      </p>
    </div>
  );
}
