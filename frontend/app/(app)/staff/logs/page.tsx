"use client";

/** Staff Email Log. Role comes from the recipient User row when known. */
import { useEffect, useMemo, useState } from "react";
import { DownloadButton } from "@/components/DownloadButton";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { SelectVisibleButton } from "@/components/SelectVisibleButton";
import { useConfirm } from "@/components/ConfirmModal";
import { Button, Input, Select } from "@/components/ui";
import { api } from "@/lib/api";
import { roleLabel } from "@/lib/names";

type SortKey =
  | "studentEid"
  | "studentId"
  | "role"
  | "toEmail"
  | "subject"
  | "status"
  | "errorMessage"
  | "createdAt"
  | "template";

type LogRow = {
  id: number;
  studentEid: string | null;
  studentId: string | null;
  role: string | null;
  toEmail: string;
  subject: string;
  status: string;
  errorMessage?: string | null;
  template: string;
  createdAt: string;
};

type Template = { id: number; name: string };

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export default function LogsPage() {
  const [rows, setRows] = useState<LogRow[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [template, setTemplate] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("createdAt");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { confirm, dialog } = useConfirm();

  async function loadLogs() {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    params.set("sortBy", sortBy);
    params.set("order", order);
    if (template !== "all") params.set("template", template);
    if (search.trim()) params.set("search", search.trim());
    const data = await api<{ logs: LogRow[]; total: number }>(`/api/email/logs?${params}`);
    setRows(data.logs);
    setTotal(data.total);
    setSelected([]);
  }

  useEffect(() => {
    api<Template[]>("/api/email/templates").then(setTemplates).catch(() => setTemplates([]));
  }, []);

  useEffect(() => {
    void loadLogs().catch((err) => setMessage(err instanceof Error ? err.message : "Could not load email log"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, template, search, sortBy, order]);

  const templateOptions = useMemo(() => {
    const names = new Set(templates.map((item) => item.name));
    for (const row of rows) names.add(row.template);
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [templates, rows]);

  const exportQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (template !== "all") params.set("template", template);
    if (search.trim()) params.set("search", search.trim());
    params.set("sortBy", sortBy);
    params.set("order", order);
    return params.toString();
  }, [template, search, sortBy, order]);

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const allChecked = rows.length > 0 && rows.every((row) => selected.includes(row.id));

  function toggleSort(key: SortKey) {
    setPage(1);
    if (sortBy === key) setOrder(order === "asc" ? "desc" : "asc");
    else {
      setSortBy(key);
      setOrder("asc");
    }
  }

  const columns: { key: SortKey; header: string }[] = [
    { key: "studentEid", header: "EID" },
    { key: "studentId", header: "Student ID" },
    { key: "role", header: "Role" },
    { key: "toEmail", header: "Email" },
    { key: "subject", header: "Subject" },
    { key: "status", header: "Status" },
    { key: "errorMessage", header: "Failure reason" },
    { key: "createdAt", header: "Date" },
    { key: "template", header: "Template" },
  ];

  return (
    <div className="w-full min-w-0">
      <PageCrumb items={["Email Log"]} />
      <h1 className="text-2xl font-semibold">Email Log</h1>
      <p className="mt-1 text-sm text-slate-600">
        This page displays recent email notifications. If any emails failed, select them, then click Resend Emails.
      </p>
      <div className="mb-4 mt-4 flex flex-wrap items-center gap-2">
        <SelectVisibleButton
          count={rows.length}
          allChecked={allChecked}
          onToggle={() => {
            if (allChecked) setSelected([]);
            else setSelected(rows.map((row) => row.id));
          }}
        />
        <DownloadButton
          label="Download"
          path={exportQuery ? `/api/email/logs/export?${exportQuery}` : "/api/email/logs/export"}
          filename="email-logs"
        />
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMessage("");
            try {
              const result = await api<{ to: string }>("/api/email/test", { method: "POST", body: JSON.stringify({}) });
              setMessage(`Test email sent to ${result.to}.`);
              await loadLogs();
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Could not send test email");
              await loadLogs();
            } finally {
              setBusy(false);
            }
          }}
        >
          Send Test Email
        </Button>
        <Button
          disabled={busy}
          onClick={async () => {
            if (selected.length === 0) {
              setMessage("Select one or more emails to resend.");
              return;
            }
            setBusy(true);
            setMessage("");
            try {
              const result = await api<{ resent: number }>("/api/email/logs/resend", {
                method: "POST",
                body: JSON.stringify({ ids: selected }),
              });
              setMessage(`Resent ${result.resent} email(s).`);
              await loadLogs();
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Could not resend emails");
            } finally {
              setBusy(false);
            }
          }}
        >
          Resend Emails
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={async () => {
            if (
              !(await confirm("Clear all email logs? This cannot be undone.", {
                title: "Clear email logs?",
                confirmLabel: "Clear logs",
                confirmVariant: "danger",
              }))
            )
              return;
            setBusy(true);
            try {
              await api("/api/email/logs", { method: "DELETE" });
              await loadLogs();
              setMessage("All email logs were cleared.");
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Could not clear logs");
            } finally {
              setBusy(false);
            }
          }}
        >
          Clear All Logs
        </Button>
      </div>
      {message ? <p className="mb-3 text-sm text-emerald-700">{message}</p> : null}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <label className="flex items-center gap-2">
          Filter by Template:
          <Select
            className="w-56"
            value={template}
            onChange={(value) => {
              setTemplate(value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All Types" },
              ...templateOptions.map((name) => ({ value: name, label: name })),
            ]}
          />
        </label>
        <label className="flex items-center gap-2">
          Search:
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-56"
          />
        </label>
      </div>
      <div className="mb-3 flex items-center gap-2 text-sm">
        Show
        <Select
          className="w-24"
          value={String(pageSize)}
          onChange={(value) => {
            setPageSize(Number(value));
            setPage(1);
          }}
          options={[
            { value: "10", label: "10" },
            { value: "25", label: "25" },
            { value: "50", label: "50" },
            { value: "100", label: "100" },
          ]}
        />
        entries
      </div>
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr className="align-middle">
              <th className="w-10 px-3 py-2.5 text-center">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={(e) => setSelected(e.target.checked ? rows.map((row) => row.id) : [])}
                />
              </th>
              {columns.map((col) => (
                <th key={col.key} className="px-3 py-2.5">
                  <button type="button" className="text-left uppercase" onClick={() => toggleSort(col.key)}>
                    {col.header}
                    {sortBy === col.key ? (order === "desc" ? " ↓" : " ↑") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={10}>
                  No data available in table
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-t align-middle text-slate-700">
                  <td className="px-3 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={selected.includes(row.id)}
                      onChange={(e) =>
                        setSelected(e.target.checked ? [...selected, row.id] : selected.filter((id) => id !== row.id))
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.studentEid}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.studentId}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.role ? roleLabel(row.role) : ""}</td>
                  <td className="px-3 py-2.5">{row.toEmail}</td>
                  <td className="px-3 py-2.5">{row.subject}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.status === "success" ? "Success" : "Failed"}</td>
                  <td className="px-3 py-2.5">{row.errorMessage ?? ""}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{formatDate(row.createdAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.template}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <p>
          Showing {from} to {to} of {total} entries
        </p>
        <div className="flex items-center gap-1">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          {Array.from({ length: pages }, (_, i) => i + 1)
            .slice(0, 8)
            .map((n) => (
              <button
                key={n}
                type="button"
                className={`min-w-8 rounded px-2 py-1 ${n === page ? "bg-[#0e7490] text-white" : "border bg-white"}`}
                onClick={() => setPage(n)}
              >
                {n}
              </button>
            ))}
          <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      </div>
      {dialog}
    </div>
  );
}
