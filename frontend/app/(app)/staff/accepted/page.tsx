"use client";

/** Accepted groups, plus a staff leftover placement that does not email the professor. */
import { useEffect, useState } from "react";
import { ApplicationTable } from "@/components/ApplicationTable";
import { DownloadButton } from "@/components/DownloadButton";
import { Button, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Application, ProjectGroup, Topic } from "@/lib/types";

export default function AcceptedGroupsPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [groups, setGroups] = useState<ProjectGroup[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [groupId, setGroupId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [accepted, unplaced, topicRows] = await Promise.all([
      api<{ applications: Application[] }>("/api/applications/accepted-all"),
      api<{ groups: ProjectGroup[] }>("/api/groups/unplaced"),
      api<{ topics: Topic[] }>("/api/topics"),
    ]);
    setRows(accepted.applications);
    setGroups(unplaced.groups);
    setTopics(topicRows.topics);
    setGroupId(unplaced.groups[0] ? String(unplaced.groups[0].id) : "");
    setTopicId(topicRows.topics[0] ? String(topicRows.topics[0].id) : "");
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load accepted groups"));
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">Accepted groups</span>
      </p>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Accepted groups</h1>
          <p className="mt-1 text-sm text-slate-600">
            Groups a supervisor has accepted. You can also record a leftover placement. That professor is not emailed.
          </p>
        </div>
        <DownloadButton
          csv={{ path: "/api/applications/accepted-all/export?format=csv", filename: "accepted-groups.csv" }}
          xlsx={{ path: "/api/applications/accepted-all/export?format=xlsx", filename: "accepted-groups.xlsx" }}
        />
      </div>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <form
        className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!groupId || !topicId) {
            setError("Choose a group and a topic.");
            return;
          }
          setBusy(true);
          setError("");
          setMessage("");
          try {
            await api("/api/applications/staff", {
              method: "POST",
              body: JSON.stringify({ groupId: Number(groupId), topicId: Number(topicId) }),
            });
            setMessage("Placement recorded.");
            await load();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not record the placement");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Group not yet placed</span>
          <Select
            value={groupId}
            onChange={setGroupId}
            options={groups.length ? groups.map((group) => ({ value: String(group.id), label: `${group.name} (${group.course})` })) : [{ value: "", label: "No group waiting" }]}
            className="min-w-56"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Topic</span>
          <Select
            value={topicId}
            onChange={setTopicId}
            options={topics.length ? topics.map((topic) => ({ value: String(topic.id), label: topic.title })) : [{ value: "", label: "No topics" }]}
            className="min-w-56"
          />
        </label>
        <Button type="submit" disabled={busy || !groups.length || !topics.length}>
          Record placement
        </Button>
      </form>
      <ApplicationTable rows={rows} empty="No accepted groups yet" />
    </div>
  );
}
