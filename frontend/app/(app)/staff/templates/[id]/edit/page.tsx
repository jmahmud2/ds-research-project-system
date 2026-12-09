"use client";

/** Edit subject/body. Stock templates are overwritten from seedTemplates.ts on the next API restart. */
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { Button, Input, Textarea } from "@/components/ui";
import { api } from "@/lib/api";
import { ParameterBox } from "@/components/ParameterBox";
import { templateParameters } from "@/lib/templateParams";

type Template = { id: number; name: string; subject: string; body: string };

export default function EditTemplatePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [template, setTemplate] = useState<Template | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Template>(`/api/email/templates/${params.id}`).then((row) => {
      setTemplate(row);
      setSubject(row.subject);
      setBody(row.body);
    });
  }, [params.id]);

  if (!template) return <p className="text-slate-500">Loading…</p>;
  const parameters = templateParameters(template.name, subject, body);

  return (
    <div className="max-w-5xl">
      <PageCrumb items={[{ href: "/staff/templates", label: "Email Templates" }, "Edit Template"]} />
      <h1 className="text-2xl font-semibold">Edit Template</h1>
      <form
        className="mt-4 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api(`/api/email/templates/${template.id}`, {
              method: "PATCH",
              body: JSON.stringify({ subject, body }),
            });
            router.push("/staff/templates");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save template");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Template:</span>
          <Input value={template.name} disabled className="bg-slate-100 text-slate-500" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Subject:</span>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Body:</span>
          <Textarea rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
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
