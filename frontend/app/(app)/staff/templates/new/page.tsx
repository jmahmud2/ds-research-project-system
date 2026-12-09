"use client";

/** Create a custom email template. Stock names are seeded on API start. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Input, Textarea } from "@/components/ui";
import { api } from "@/lib/api";
import { ParameterBox } from "@/components/ParameterBox";
import { templateParameters } from "@/lib/templateParams";

export default function AddTemplatePage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    subject: "",
    body: "Log in here: {system_link}\n",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const parameters = templateParameters(form.name, form.subject, form.body);

  return (
    <div className="max-w-5xl">
      <nav className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium text-slate-800">DS Research Project System</span>
        <span className="text-slate-300">|</span>
        <Link href="/staff/templates" className="text-[#0e7490]">
          Email Templates Management
        </Link>
        <span className="text-slate-400">&gt;</span>
        <span className="text-[#0e7490]">Add Template</span>
      </nav>
      <h1 className="text-2xl font-semibold">Add Template</h1>
      <form
        className="mt-4 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api("/api/email/templates", { method: "POST", body: JSON.stringify(form) });
            router.push("/staff/templates");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not add template");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Template:</span>
          <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Subject:</span>
          <Input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Body:</span>
          <Textarea rows={10} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </label>
        <p className="text-sm text-slate-600">
          Keep <code className="rounded bg-slate-100 px-1">{"{system_link}"}</code> in the body. It becomes the login
          URL when the message is sent.
        </p>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={busy}>
          Save
        </Button>
      </form>
      <ParameterBox parameters={parameters} />
    </div>
  );
}
