"use client";

/** Staff edit of a faculty topic. Saving is allowed even when the professor topic-entry stage is closed. */
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { QuotaCallout } from "@/components/QuotaCallout";
import { TopicAudienceFields } from "@/components/TopicAudienceFields";
import { Button, Input, Textarea } from "@/components/ui";
import { api } from "@/lib/api";
import { quotaHint, TOPIC_QUOTA_HELP, type QuotaBudget } from "@/lib/quotas";
import type { Topic } from "@/lib/types";

export default function StaffEditTopicPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [ownerName, setOwnerName] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    remarks: "",
    groupQuota: "1",
    visibleToStudents: false,
    programme: "",
    course: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [budget, setBudget] = useState<QuotaBudget | null>(null);

  useEffect(() => {
    if (!params.id) return;
    api<{ topic: Topic }>(`/api/topics/${params.id}`)
      .then((data) => {
        setOwnerName(data.topic.owner.name);
        setForm({
          title: data.topic.title,
          description: data.topic.description,
          remarks: data.topic.remarks ?? "",
          groupQuota: String(data.topic.groupQuota),
          visibleToStudents: data.topic.visibleToStudents,
          programme: data.topic.programme,
          course: data.topic.course,
        });
        setLoaded(true);
        api<QuotaBudget>(`/api/quotas?eid=${encodeURIComponent(data.topic.owner.eid)}&topicId=${data.topic.id}`)
          .then(setBudget)
          .catch(() => setBudget(null));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load topic"));
  }, [params.id]);

  if (!loaded && error) return <p className="text-sm text-red-600">{error}</p>;
  if (!loaded) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="max-w-5xl">
      <PageCrumb items={[{ href: "/staff/topics", label: "Topic Management" }, "Edit Topic"]} />
      <h1 className="text-2xl font-semibold">Edit Topic</h1>
      <p className="mb-3 mt-1 text-sm text-slate-600">
        Edit the topic details. The professor who owns this topic does not change. Programme and course decide which
        students can apply (MSDS or MSAIFS).
      </p>
      {budget ? (
        <div className="mb-6">
          <QuotaCallout>
            {TOPIC_QUOTA_HELP}. {quotaHint(budget, "staff")}
          </QuotaCallout>
        </div>
      ) : null}
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api(`/api/topics/${params.id}`, {
              method: "PATCH",
              body: JSON.stringify({
                title: form.title.trim(),
                description: form.description.trim(),
                remarks: form.remarks.trim() || null,
                groupQuota: Number(form.groupQuota),
                visibleToStudents: form.visibleToStudents,
                programme: form.programme,
                course: form.course,
              }),
            });
            router.push("/staff/topics");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Update failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="text-sm text-slate-700">
          Professor: <span className="font-medium">{ownerName}</span>
        </p>
        <TopicAudienceFields
          programme={form.programme}
          course={form.course}
          onChange={(next) => setForm({ ...form, ...next })}
        />
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Title:</span>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Description:</span>
          <Textarea rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Remarks:</span>
          <Textarea rows={3} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Group Quota:</span>
          <Input
            type="number"
            min={1}
            value={form.groupQuota}
            onChange={(e) => setForm({ ...form, groupQuota: e.target.value })}
            className="w-28"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">State:</span>
          <select
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            value={form.visibleToStudents ? "show" : "hide"}
            onChange={(e) => setForm({ ...form, visibleToStudents: e.target.value === "show" })}
          >
            <option value="hide">Hide</option>
            <option value="show">Show</option>
          </select>
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={busy}>
          Update
        </Button>
      </form>
    </div>
  );
}
