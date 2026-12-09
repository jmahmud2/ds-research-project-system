"use client";

/** Staff Email Templates. Names should stay as seeded so the API can find them. */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton, EditIconButton } from "@/components/ActionIcons";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { Button, Input } from "@/components/ui";
import { api } from "@/lib/api";

type Template = { id: number; name: string; subject: string; body: string };

export default function TemplatesPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Template[]>([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setRows(await api<Template[]>("/api/email/templates"));
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => `${row.name} ${row.subject}`.toLowerCase().includes(q));
  }, [rows, search]);

  return (
    <div className="max-w-6xl">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">Email Templates</span>
      </p>
      <h1 className="mt-1 text-2xl font-semibold">Email Templates</h1>
      <p className="mt-1 text-sm text-slate-600">
        On this page, you can modify the subject and body of email templates, utilizing the provided parameters to
        tailor your communications.
      </p>
      <div className="mb-4 mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={() => router.push("/staff/templates/new")}>Add Template</Button>
      </div>
      {message ? <p className="mb-3 text-sm text-red-600">{message}</p> : null}
      <div className="mb-3 flex justify-end">
        <label className="flex min-w-0 w-full items-center gap-2 text-sm sm:w-auto">
          Search:
          <Input value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 sm:w-56" />
        </label>
      </div>
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr className="align-middle">
              <th className="px-3 py-2.5">Name</th>
              <th className="px-3 py-2.5">Subject</th>
              <th className="w-28 px-3 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={3}>
                  No data available in table
                </td>
              </tr>
            ) : (
              filtered.map((template) => (
                <tr key={template.id} className="border-t align-top text-slate-700">
                  <td className="break-words px-3 py-3">{template.name}</td>
                  <td className="break-words px-3 py-3">{template.subject}</td>
                  <td className="px-3 py-3">
                    <div className="flex gap-1.5">
                      <EditIconButton href={`/staff/templates/${template.id}/edit`} />
                      <DeleteIconButton
                        onClick={async () => {
                          if (!confirm(`Delete template ${template.name}?`)) return;
                          try {
                            await api(`/api/email/templates/${template.id}`, { method: "DELETE" });
                            await load();
                          } catch (err) {
                            setMessage(err instanceof Error ? err.message : "Could not delete");
                          }
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
    </div>
  );
}
