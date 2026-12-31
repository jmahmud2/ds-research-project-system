"use client";

/** Staff Email Templates. Names should stay as seeded so the API can find them. */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton, EditIconButton } from "@/components/ActionIcons";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { SearchField, ShowingLine } from "@/components/ListChrome";
import { useConfirm } from "@/components/ConfirmModal";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";

type Template = { id: number; name: string; subject: string; body: string };

export default function TemplatesPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Template[]>([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const { confirm, dialog } = useConfirm();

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
      <PageCrumb items={["Email Templates"]} />
      <h1 className="mt-1 text-2xl font-semibold">Email Templates</h1>
      <p className="mt-1 text-sm text-slate-600">
        On this page, you can modify the subject and body of email templates, utilizing the provided parameters to
        tailor your communications.
      </p>
      <div className="mb-4 mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={() => router.push("/staff/templates/new")}>Add Template</Button>
      </div>
      {message ? <p className="mb-3 text-sm text-red-600">{message}</p> : null}
      <SearchField value={search} onChange={setSearch} />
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
                          if (
                            !(await confirm(`Delete template ${template.name}?`, {
                              title: "Delete template?",
                              confirmLabel: "Delete",
                              confirmVariant: "danger",
                            }))
                          )
                            return;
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
      <ShowingLine count={filtered.length} />
      {dialog}
    </div>
  );
}
