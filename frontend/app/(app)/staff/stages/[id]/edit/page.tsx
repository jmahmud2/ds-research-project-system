"use client";

/** Edit one stage’s start and end dates. Open/closed is by local calendar day. */
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageCopyright, PageCrumb } from "@/components/PageChrome";
import { Button, Input } from "@/components/ui";
import { api } from "@/lib/api";

type Stage = {
  id: number;
  description: string;
  startDate: string | null;
  endDate: string | null;
};

function toInputDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export default function EditStagePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [stage, setStage] = useState<Stage | null>(null);
  const [form, setForm] = useState({ description: "", startDate: "", endDate: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    api<Stage>(`/api/stages/${params.id}`)
      .then((row) => {
        setStage(row);
        setForm({
          description: row.description,
          startDate: toInputDate(row.startDate),
          endDate: toInputDate(row.endDate),
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load stage"));
  }, [params.id]);

  if (!stage && error) return <p className="text-sm text-red-600">{error}</p>;
  if (!stage) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="max-w-5xl">
      <PageCrumb items={[{ href: "/staff/stages", label: "Stage Management" }, "Edit Stage"]} />
      <h1 className="text-2xl font-semibold">Edit Stage</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">
        In this page, you can edit the description to reflect the current tasks, and adjust the start and end dates.
      </p>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setBusy(true);
          try {
            await api(`/api/stages/${stage.id}`, {
              method: "PATCH",
              body: JSON.stringify(form),
            });
            router.push("/staff/stages");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Update failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Stage Description:</span>
          <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Start Date:</span>
          <Input
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">End Date:</span>
          <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={busy}>
          Update
        </Button>
      </form>
      <PageCopyright />
    </div>
  );
}
