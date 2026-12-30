"use client";

/** Professor add topic. Allowed only while the topic-entry stage is open and they have remaining group quota. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { QuotaCallout } from "@/components/QuotaCallout";
import { TopicAudienceFields } from "@/components/TopicAudienceFields";
import { Button, Input, Textarea } from "@/components/ui";
import { api } from "@/lib/api";
import { defaultTopicQuota, quotaHint, TOPIC_QUOTA_HELP, type QuotaBudget } from "@/lib/quotas";

export default function TeacherNewTopicPage() {
  const router = useRouter();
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
  const [canAdd, setCanAdd] = useState(true);
  const [budget, setBudget] = useState<QuotaBudget | null>(null);

  useEffect(() => {
    api<{ allowed: boolean; reason?: string }>("/api/topics/window")
      .then((window) => {
        setCanAdd(window.allowed);
        if (!window.allowed) setError(window.reason || "Professors can add topics while the topic-entry stage is open.");
      })
      .catch(() => {
        setCanAdd(false);
        setError("Professors can add topics while the topic-entry stage is open.");
      });
    api<QuotaBudget>("/api/quotas/me")
      .then((quota) => {
        setBudget(quota);
        setForm((current) => ({ ...current, groupQuota: String(defaultTopicQuota(quota, Number(current.groupQuota) || 1)) }));
      })
      .catch(() => setBudget(null));
  }, []);

  return (
    <div className="max-w-5xl">
      <PageCrumb items={[{ href: "/teacher/topics", label: "Topic Management" }, "Add New Topic"]} />
      <h1 className="text-2xl font-semibold">Add New Topic</h1>
      <p className="mb-3 mt-1 text-sm text-slate-600">
        Set the programme, course, title, description, group quota, and whether students can see it. MSDS students only
        see MSDS topics; MSAIFS students only see MSAIFS topics.
      </p>
      <div className="mb-6">
        <QuotaCallout>
          Group quota is taken from your remaining supervision allowance. {TOPIC_QUOTA_HELP}.
          {budget ? ` ${quotaHint(budget, "self")}` : ""}
        </QuotaCallout>
      </div>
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
                title: form.title.trim(),
                description: form.description.trim(),
                remarks: form.remarks.trim() || undefined,
                groupQuota: Number(form.groupQuota),
                visibleToStudents: form.visibleToStudents,
                programme: form.programme,
                course: form.course,
              }),
            });
            router.push("/teacher/topics");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not add topic");
          } finally {
            setBusy(false);
          }
        }}
      >
        <TopicAudienceFields
          programme={form.programme}
          course={form.course}
          onChange={(next) => setForm({ ...form, ...next })}
        />
        <Field label="Title:">
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Description:">
          <Textarea rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Field label="Remarks:">
          <Textarea rows={3} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
        </Field>
        <Field label="Group Quota:" hint={TOPIC_QUOTA_HELP}>
          <Input
            type="number"
            min={1}
            value={form.groupQuota}
            onChange={(e) => setForm({ ...form, groupQuota: e.target.value })}
            className="w-28"
          />
        </Field>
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
        <Button type="submit" disabled={busy || !canAdd}>
          Add Topic
        </Button>
      </form>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex flex-wrap items-baseline gap-x-2 text-sm text-slate-700">
        <span>{label}</span>
        {hint ? <span className="font-normal text-slate-500">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}
