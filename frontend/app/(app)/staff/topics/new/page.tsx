"use client";

/** Staff add a faculty topic by choosing the professor who owns it. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { QuotaCallout } from "@/components/QuotaCallout";
import { TopicAudienceFields } from "@/components/TopicAudienceFields";
import { Button, Input, Textarea } from "@/components/ui";
import { api } from "@/lib/api";
import { teacherDisplayName } from "@/lib/names";
import { defaultTopicQuota, quotaHint, TOPIC_QUOTA_HELP, type QuotaBudget } from "@/lib/quotas";

type Teacher = { eid: string; firstName: string; lastName: string };

export default function StaffNewTopicPage() {
  const router = useRouter();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [form, setForm] = useState({
    ownerEid: "",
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
  const [budget, setBudget] = useState<QuotaBudget | null>(null);

  useEffect(() => {
    api<{ items: Teacher[] }>("/api/users?role=teacher&pageSize=500&sortBy=lastName")
      .then((result) => setTeachers(result.items))
      .catch(() => setTeachers([]));
  }, []);

  useEffect(() => {
    if (!form.ownerEid) {
      setBudget(null);
      return;
    }
    api<QuotaBudget>(`/api/quotas?eid=${encodeURIComponent(form.ownerEid)}`)
      .then((quota) => {
        setBudget(quota);
        setForm((current) => ({ ...current, groupQuota: String(defaultTopicQuota(quota, Number(current.groupQuota) || 1)) }));
      })
      .catch(() => setBudget(null));
  }, [form.ownerEid]);

  return (
    <div className="max-w-5xl">
      <PageCrumb items={[{ href: "/staff/topics", label: "Topic Management" }, "Add New Topic"]} />
      <h1 className="text-2xl font-semibold">Add New Topic</h1>
      <p className="mb-3 mt-1 text-sm text-slate-600">
        Choose the professor who owns the topic, then set the programme, course, title, description, group quota, and
        whether students can see it. You can add a topic at any time, even when the topic-entry stage is closed.
        Students only see topics for their own programme.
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
            await api("/api/topics", {
              method: "POST",
              body: JSON.stringify({
                ownerEid: form.ownerEid,
                title: form.title.trim(),
                description: form.description.trim(),
                remarks: form.remarks.trim() || undefined,
                groupQuota: Number(form.groupQuota),
                visibleToStudents: form.visibleToStudents,
                programme: form.programme,
                course: form.course,
              }),
            });
            router.push("/staff/topics");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not add topic");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Professor (Topic Owner):</span>
          <select
            required
            className="box-border w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            value={form.ownerEid}
            onChange={(e) => setForm({ ...form, ownerEid: e.target.value })}
          >
            <option value="">Select professor</option>
            {teachers.map((teacher) => (
              <option key={teacher.eid} value={teacher.eid}>
                {teacherDisplayName(teacher.firstName, teacher.lastName)}
              </option>
            ))}
          </select>
        </label>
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
          <span className="mb-1 flex flex-wrap items-baseline gap-x-2 text-sm text-slate-700">
            <span>Group Quota:</span>
            <span className="font-normal text-slate-500">{TOPIC_QUOTA_HELP}</span>
          </span>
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
          Add Topic
        </Button>
      </form>
    </div>
  );
}
