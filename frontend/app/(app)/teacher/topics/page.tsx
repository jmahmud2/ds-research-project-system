"use client";

/** Professor topics. Create and edit only while topic collection is open. */
import { useEffect, useState } from "react";
import { Button, Input, Textarea } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Topic } from "@/lib/types";

const empty = { title: "", description: "", remarks: "", groupQuota: "1", visibleToStudents: false };

export default function MyTopicsPage() {
  const [rows, setRows] = useState<Topic[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ topics: Topic[] }>("/api/topics");
    setRows(data.topics);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load topics"));
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">My topics</span>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">My topics</h1>
        <p className="mt-1 text-sm text-slate-600">
          Post a topic while topic collection is open. Group quota is how many groups you will supervise on this topic.
          Students see the topic only when you mark it visible and applications are open.
        </p>
      </div>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <form
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          setMessage("");
          const body = {
            title: form.title.trim(),
            description: form.description.trim(),
            remarks: form.remarks.trim(),
            groupQuota: Number(form.groupQuota),
            visibleToStudents: form.visibleToStudents,
          };
          try {
            if (editing) {
              await api(`/api/topics/${editing}`, { method: "PATCH", body: JSON.stringify(body) });
              setMessage("Topic updated.");
            } else {
              await api("/api/topics", { method: "POST", body: JSON.stringify(body) });
              setMessage("Topic posted.");
            }
            setForm(empty);
            setEditing(null);
            await load();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not save the topic");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block">Title</span>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block">Description</span>
          <Textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block">Remarks</span>
          <Textarea rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
        </label>
        <div className="flex flex-wrap items-end gap-4">
          <label className="block text-sm">
            <span className="mb-1 block">Group quota</span>
            <Input
              type="number"
              min={1}
              value={form.groupQuota}
              onChange={(e) => setForm({ ...form, groupQuota: e.target.value })}
              className="w-28"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.visibleToStudents}
              onChange={(e) => setForm({ ...form, visibleToStudents: e.target.checked })}
            />
            Visible to students
          </label>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {editing ? "Save topic" : "Post topic"}
          </Button>
          {editing ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditing(null);
                setForm(empty);
              }}
            >
              Cancel
            </Button>
          ) : null}
        </div>
      </form>
      <div className="space-y-3">
        {rows.length === 0 ? <p className="text-sm text-slate-500">You have not posted a topic yet.</p> : null}
        {rows.map((row) => (
          <article key={row.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">{row.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{row.description}</p>
            <p className="mt-2 text-xs text-slate-500">
              Quota {row.groupQuota}. {row.acceptedCount} accepted, {row.pendingCount} waiting.{" "}
              {row.visibleToStudents ? "Visible to students." : "Hidden from students."}
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(row.id);
                  setForm({
                    title: row.title,
                    description: row.description,
                    remarks: row.remarks ?? "",
                    groupQuota: String(row.groupQuota),
                    visibleToStudents: row.visibleToStudents,
                  });
                }}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  if (!confirm(`Remove “${row.title}”?`)) return;
                  setError("");
                  try {
                    await api(`/api/topics/${row.id}`, { method: "DELETE" });
                    await load();
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : "Could not remove the topic");
                  }
                }}
              >
                Remove
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
