"use client";

/** Staff User Management. Students need a programme and a course. Professors are DS faculty. */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DeleteIconButton, EditIconButton, MailIconButton } from "@/components/ActionIcons";
import { PageCrumb } from "@/components/PageChrome";
import { DownloadButton } from "@/components/DownloadButton";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { SelectVisibleButton } from "@/components/SelectVisibleButton";
import { useConfirm } from "@/components/ConfirmModal";
import { Button, Card, Input, Select, Textarea } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { appBasePath } from "@/lib/basePath";
import { personDisplayName, roleLabel } from "@/lib/names";
import type { StudyProgramme } from "@/lib/programmes";
import { courseForProgramme, syncProgrammeCourse } from "@/lib/programmeCourse";
import { fillTemplate } from "@/lib/templateParams";

type User = {
  id: number;
  eid: string;
  studentId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  programme: string | null;
  course: string | null;
  term: string | null;
  termLabel?: string;
  createdAt: string;
  lastAccess: string | null;
};

type ListResponse = { items: User[]; total: number; page: number; pageSize: number };
type Template = { id: number; name: string; subject: string; body: string };

function userMailParams(user: User) {
  return {
    name: personDisplayName(user.firstName, user.lastName),
    firstname: user.firstName,
    lastname: user.lastName,
    EID: user.eid,
    eid: user.eid,
    email: user.email,
    studentId: user.studentId ?? "",
    student_id: user.studentId ?? "",
    programme: user.programme ?? "",
    course: user.course ?? "",
    system_link: typeof window === "undefined" ? "" : `${window.location.origin}${appBasePath()}`,
    link: typeof window === "undefined" ? "" : `${window.location.origin}${appBasePath()}`,
  };
}

const emptyFilters = {
  eid: "",
  studentId: "",
  name: "",
  email: "",
  role: "",
  programme: "",
  course: "",
  term: "",
};

const emptyForm = {
  eid: "",
  studentId: "",
  firstName: "",
  lastName: "",
  email: "", // staff types this; never pre-filled or browser-autofilled
  password: "", // leave blank so the default (EID or Student ID) is used
  role: "student",
  programme: "",
  course: "",
};

const COLUMNS: { key: string; header: string }[] = [
  { key: "eid", header: "EID" },
  { key: "studentId", header: "STUDENT ID" },
  { key: "lastName", header: "NAME" },
  { key: "email", header: "EMAIL" },
  { key: "role", header: "ROLE" },
  { key: "programme", header: "PROGRAMME" },
  { key: "course", header: "COURSE" },
  { key: "createdAt", header: "CREATED AT" },
  { key: "lastAccess", header: "LAST ACCESS" },
  { key: "actions", header: "ACTIONS" },
];

function formatDate(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export default function UsersPage() {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [data, setData] = useState<ListResponse>({ items: [], total: 0, page: 1, pageSize: 100 });
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [sortBy, setSortBy] = useState("eid");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [selected, setSelected] = useState<number[]>([]);
  const [panel, setPanel] = useState<"add" | "mail" | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [mail, setMail] = useState({ subject: "", body: "" });
  const [mailTemplate, setMailTemplate] = useState("");
  const [mailCc, setMailCc] = useState("");
  const [mailBcc, setMailBcc] = useState("");
  const [mailFiles, setMailFiles] = useState<File[]>([]);
  const [attachManual, setAttachManual] = useState(true);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [mailUser, setMailUser] = useState<User | null>(null);
  const [mailError, setMailError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [programmes, setProgrammes] = useState<StudyProgramme[]>([]);

  function resetMailPanel() {
    setMail({ subject: "", body: "" });
    setMailTemplate("");
    setMailCc("");
    setMailBcc("");
    setMailFiles([]);
    setAttachManual(true);
    setMailError("");
  }

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const from = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const to = Math.min(data.page * data.pageSize, data.total);

  async function load(opts?: {
    page?: number;
    sortBy?: string;
    order?: "asc" | "desc";
    pageSize?: number;
    search?: string;
    filters?: typeof filters;
  }) {
    const nextPage = opts?.page ?? page;
    const nextSort = opts?.sortBy ?? sortBy;
    const nextOrder = opts?.order ?? order;
    const nextSize = opts?.pageSize ?? pageSize;
    const nextSearch = opts?.search ?? search;
    const nextFilters = opts?.filters ?? filters;
    const q = new URLSearchParams({
      search: nextSearch,
      sortBy: nextSort,
      order: nextOrder,
      page: String(nextPage),
      pageSize: String(nextSize),
    });
    (Object.entries(nextFilters) as [keyof typeof filters, string][]).forEach(([key, value]) => {
      if (value.trim()) q.set(key, value.trim());
    });
    const result = await api<ListResponse>(`/api/users?${q}`);
    setData(result);
    setSelected([]);
  }

  useEffect(() => {
    api<Template[]>("/api/email/templates").then(setTemplates).catch(() => setTemplates([]));
    api<{ programmes: StudyProgramme[] }>("/api/programmes")
      .then((data) => setProgrammes(data.programmes))
      .catch(() => setProgrammes([]));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const added = params.get("added");
    if (added != null) {
      const n = Number(added);
      const failed = Number(params.get("failed") || "0");
      setMessage(
        failed
          ? `${n} user(s) imported. ${failed} row(s) failed.`
          : n === 1
            ? "1 user imported. Login details were emailed automatically."
            : `${n} user(s) imported.`,
      );
      setSearch("");
      setFilters(emptyFilters);
      setPage(1);
      setSortBy("createdAt");
      setOrder("desc");
      setPanel(null);
      window.history.replaceState(null, "", window.location.pathname);
      void load({ page: 1, search: "", filters: emptyFilters, sortBy: "createdAt", order: "desc" });
      return;
    }
    const timer = window.setTimeout(() => {
      setPage(1);
      void load({ page: 1, search });
    }, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filters]);

  const allChecked = useMemo(
    () => data.items.length > 0 && data.items.every((u) => selected.includes(u.id)),
    [data.items, selected],
  );

  function toggleSort(key: string) {
    if (key === "actions") return;
    const nextOrder = sortBy === key && order === "asc" ? "desc" : "asc";
    setSortBy(key);
    setOrder(nextOrder);
    void load({ sortBy: key, order: nextOrder, page: 1 });
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <PageCrumb items={["User Management"]} />
      <div>
        <h1 className="text-2xl font-semibold">User Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          This page provides tools to manage user accounts. You can add new users, edit existing user details, delete
          users, or upload user information in bulk. Record each student’s programme and course from Programme
          Management (group size is set there too). Add students for the live term only. Their term is recorded when you
          archive that wave, so Sem B and Summer are not mixed. Professors are Data
          Science faculty. Use the boxes under each column to filter the list. Default password is EID for
          staff and professors, and Student ID for students.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SelectVisibleButton
          count={data.items.length}
          allChecked={allChecked}
          onToggle={() => {
            if (allChecked) setSelected([]);
            else setSelected(data.items.map((user) => user.id));
          }}
        />
        <Button
          onClick={() => {
            setPanel(panel === "add" ? null : "add");
            setForm({
              ...emptyForm,
              programme: programmes[0]?.name ?? "",
              course: courseForProgramme(programmes[0]?.name ?? "", programmes),
            });
            setFormError("");
          }}
        >
          Add User
        </Button>
        <Button onClick={() => router.push("/staff/users/upload")}>Batch upload users</Button>
        <Button
          onClick={() => {
            if (selected.length === 0) {
              setMessage("Select at least one user.");
              return;
            }
            setMessage("");
            setMailUser(null);
            resetMailPanel();
            setPanel("mail");
          }}
        >
          Send email to selected users
        </Button>
        <Button
          onClick={async () => {
            if (selected.length === 0) {
              setMessage("Select at least one user.");
              return;
            }
            try {
              await api("/api/users/send-passwords", { method: "POST", body: JSON.stringify({ ids: selected }) });
              setMessage("Password emails sent.");
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Could not send passwords");
            }
          }}
        >
          Send password
        </Button>
        <Button
          variant="danger"
          onClick={async () => {
            if (selected.length === 0) {
              setMessage("Select at least one user.");
              return;
            }
            if (
              !(await confirm(`Delete ${selected.length} selected user(s)?`, {
                title: "Delete users?",
                confirmLabel: "Delete",
                confirmVariant: "danger",
              }))
            )
              return;
            try {
              await api("/api/users/delete", { method: "POST", body: JSON.stringify({ ids: selected }) });
              await load();
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Could not delete users");
            }
          }}
        >
          Delete
        </Button>
        <DownloadButton label="Download Users" path="/api/users/export" filename="users" />
      </div>
      {message ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      ) : null}

      {panel === "add" ? (
        <Card title="Add User">
          <form autoComplete="off" onSubmit={(e) => e.preventDefault()}>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">EID</span>
              <Input value={form.eid} onChange={(e) => setForm({ ...form, eid: e.target.value })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">Student ID</span>
              <Input value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} />
              {form.role === "student" ? (
                <span className="mt-1 block text-xs text-slate-500">Required for students. This is their default password.</span>
              ) : null}
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">Given names</span>
              <Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">Surname</span>
              <Input
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value.toUpperCase() })}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">Email</span>
              <Input
                type="email"
                name="staff-add-email"
                autoComplete="off"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">Password</span>
              <Input
                type="password"
                name="staff-add-password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <span className="mt-1 block text-xs text-slate-500">
                Leave blank to use the EID (staff and professors) or Student ID (students). Login details are emailed
                automatically.
              </span>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">Role</span>
              <Select
                value={form.role}
                onChange={(role) => setForm({ ...form, role })}
                options={[
                  { value: "staff", label: "Staff" },
                  { value: "teacher", label: "Professor" },
                  { value: "student", label: "Student" },
                ]}
              />
            </label>
            {form.role === "student" ? (
              <>
                <label className="block text-sm">
                  <span className="mb-1 block text-slate-700">Programme</span>
                  {/* Every programme stays in the list; course is filled from the pair, not a second filter. */}
                  <Select
                    value={form.programme}
                    onChange={(programme) =>
                      setForm({ ...form, ...syncProgrammeCourse("programme", programme, form, programmes) })
                    }
                    options={programmes.map((row) => ({ value: row.name, label: row.name }))}
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-slate-700">Course</span>
                  <Input value={form.course} disabled className="bg-slate-100 text-slate-600" />
                  <span className="mt-1 block text-xs text-slate-500">Filled from Programme Management.</span>
                </label>
              </>
            ) : null}
          </div>
          {formError ? <p className="mt-3 text-sm text-red-600">{formError}</p> : null}
          <div className="mt-3 flex gap-2">
            <Button
              disabled={saving}
              onClick={async () => {
                setFormError("");
                if (form.role === "student" && !form.studentId.trim()) {
                  setFormError("Student ID is required. It is the student’s default password.");
                  return;
                }
                setSaving(true);
                try {
                  await api("/api/users", {
                    method: "POST",
                    body: JSON.stringify({
                      eid: form.eid.trim(),
                      studentId: form.studentId.trim() || null,
                      firstName: form.firstName.trim(),
                      lastName: form.lastName.trim().toUpperCase(),
                      email: form.email.trim(),
                      password: form.password || undefined,
                      role: form.role,
                      programme: form.role === "student" ? form.programme : null,
                      course: form.role === "student" ? form.course : null,
                    }),
                  });
                  setPanel(null);
                  setForm(emptyForm);
                  setSearch("");
                  setFilters(emptyFilters);
                  setPage(1);
                  setSortBy("createdAt");
                  setOrder("desc");
                  setMessage("User added. Login details were emailed automatically.");
                  await load({
                    page: 1,
                    search: "",
                    filters: emptyFilters,
                    sortBy: "createdAt",
                    order: "desc",
                  });
                } catch (err) {
                  setFormError(err instanceof ApiError ? err.message : "Could not add user");
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? "Saving…" : "Submit"}
            </Button>
            <Button variant="secondary" disabled={saving} onClick={() => setPanel(null)}>
              Cancel
            </Button>
          </div>
          </form>
        </Card>
      ) : null}

      {panel === "mail" ? (
        <Card
          title={
            mailUser
              ? `Send email to ${mailUser.eid}`
              : `Send email to ${selected.length} selected user${selected.length === 1 ? "" : "s"}`
          }
        >
          <label className="mb-3 block text-sm">
            <span className="mb-1 block text-slate-700">To</span>
            <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
              {mailUser
                ? mailUser.email
                : data.items
                    .filter((user) => selected.includes(user.id))
                    .map((user) => user.email)
                    .join(", ")}
            </p>
          </label>
          <label className="mb-3 block text-sm">
            <span className="mb-1 block text-slate-700">Cc</span>
            <Input
              value={mailCc}
              onChange={(e) => setMailCc(e.target.value)}
              placeholder="Optional; separate addresses with commas"
            />
          </label>
          <label className="mb-3 block text-sm">
            <span className="mb-1 block text-slate-700">Bcc</span>
            <Input
              value={mailBcc}
              onChange={(e) => setMailBcc(e.target.value)}
              placeholder="Optional; separate addresses with commas"
            />
          </label>
          <label className="mb-3 block text-sm">
            <span className="mb-1 block text-slate-700">Template</span>
            <Select
              value={mailTemplate}
              onChange={(name) => {
                setMailTemplate(name);
                const template = templates.find((item) => item.name === name);
                if (!template) {
                  setMail({ subject: "", body: "" });
                  return;
                }
                if (mailUser) {
                  const params = userMailParams(mailUser);
                  setMail({
                    subject: fillTemplate(template.subject, params),
                    body: fillTemplate(template.body, params),
                  });
                  return;
                }
                setMail({ subject: template.subject, body: template.body });
              }}
              options={[
                { value: "", label: "Compose new" },
                ...templates.map((template) => ({ value: template.name, label: template.name })),
              ]}
            />
          </label>
          <label className="mb-3 block text-sm">
            <span className="mb-1 block text-slate-700">Subject</span>
            <Input value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-700">Body</span>
            <Textarea rows={8} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} />
          </label>
          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-slate-700">Attachments</span>
            <input
              type="file"
              multiple
              className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-[#0e7490] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-[#155e75]"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                e.target.value = "";
                setMailFiles((current) => {
                  const next = [...current];
                  for (const file of picked) {
                    if (next.length >= 5) break;
                    if (file.size > 5 * 1024 * 1024) {
                      setMailError(`${file.name} is larger than 5 MB.`);
                      continue;
                    }
                    if (next.some((item) => item.name === file.name && item.size === file.size)) continue;
                    next.push(file);
                  }
                  return next;
                });
              }}
            />
          </label>
          {mailFiles.length > 0 ? (
            <ul className="mt-2 space-y-1 text-sm text-slate-700">
              {mailFiles.map((file, index) => (
                <li key={`${file.name}-${file.size}-${index}`} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {file.name} <span className="text-slate-500">({formatFileSize(file.size)})</span>
                  </span>
                  <button
                    type="button"
                    className="shrink-0 text-xs text-[#0e7490] hover:underline"
                    onClick={() => setMailFiles((current) => current.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={attachManual}
              onChange={(e) => setAttachManual(e.target.checked)}
            />
            <span>Attach the user manual for each recipient’s role (from User Manual Management)</span>
          </label>
          <p className="mt-2 text-xs text-slate-500">
            Messages are sent from ds.go@cityu.edu.hk. You can attach up to five extra files (PDF, Office, image, CSV,
            text, or ZIP; 5 MB each). Placeholders such as {"{name}"}, {"{EID}"}, and {"{email}"} are filled for each
            selected user.
          </p>
          {mailError ? <p className="mt-2 text-sm text-red-600">{mailError}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              onClick={async () => {
                setMailError("");
                const ids = mailUser ? [mailUser.id] : selected;
                if (ids.length === 0) {
                  setMailError("Select at least one user.");
                  return;
                }
                if (!mail.subject.trim() || !mail.body.trim()) {
                  setMailError("Subject and body are required.");
                  return;
                }
                try {
                  const formData = new FormData();
                  formData.append("ids", JSON.stringify(ids));
                  formData.append("subject", mail.subject);
                  formData.append("body", mail.body);
                  if (mailTemplate) formData.append("template", mailTemplate);
                  if (mailCc.trim()) formData.append("cc", mailCc.trim());
                  if (mailBcc.trim()) formData.append("bcc", mailBcc.trim());
                  formData.append("attachManual", attachManual ? "true" : "false");
                  for (const file of mailFiles) formData.append("files", file);
                  const result = await api<{ sent: number }>("/api/users/email", {
                    method: "POST",
                    body: formData,
                  });
                  setMessage(
                    mailUser
                      ? `Email sent to ${mailUser.eid}.`
                      : `Email sent to ${result.sent} selected user${result.sent === 1 ? "" : "s"}.`,
                  );
                  setPanel(null);
                  setMailUser(null);
                  resetMailPanel();
                } catch (err) {
                  setMailError(err instanceof Error ? err.message : "Could not send email");
                }
              }}
            >
              Send
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setPanel(null);
                setMailUser(null);
                resetMailPanel();
              }}
            >
              Cancel
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="flex flex-col gap-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <label className="flex items-center gap-2">
          Show
          <Select
            className="w-24"
            value={String(pageSize)}
            onChange={(value) => {
              const size = Number(value);
              setPageSize(size);
              setPage(1);
              void load({ page: 1, pageSize: size });
            }}
            options={[
              { value: "10", label: "10" },
              { value: "25", label: "25" },
              { value: "50", label: "50" },
              { value: "100", label: "100" },
            ]}
          />
          entries
        </label>
        <label className="flex min-w-0 w-full items-center gap-2 sm:w-auto">
          Search:
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-0 flex-1 sm:w-56"
            placeholder="EID, name, email, or role"
          />
        </label>
      </div>

      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr className="align-middle">
              <th className="w-10 px-3 py-2.5 text-center">
                <input
                  type="checkbox"
                  title="Select all visible users"
                  checked={allChecked}
                  onChange={(e) => setSelected(e.target.checked ? data.items.map((u) => u.id) : [])}
                />
              </th>
              {COLUMNS.map((col) => (
                <th key={col.key} className="whitespace-nowrap px-3 py-2.5">
                  {col.key === "actions" ? (
                    col.header
                  ) : (
                    <button type="button" className="text-left" onClick={() => toggleSort(col.key)}>
                      {col.header}
                      {sortBy === col.key ? (order === "desc" ? " ↓" : " ↑") : ""}
                    </button>
                  )}
                </th>
              ))}
            </tr>
            <tr className="align-middle font-normal">
              <th className="px-3 py-1.5" />
              {(
                [
                  ["eid", "text"],
                  ["studentId", "text"],
                  ["name", "text"],
                  ["email", "text"],
                  ["role", "role"],
                  ["programme", "programme"],
                  ["course", "course"],
                  ["createdAt", "none"],
                  ["lastAccess", "none"],
                  ["actions", "none"],
                ] as const
              ).map(([key, kind]) => (
                <th key={key} className="px-2 py-1.5">
                  {kind === "text" ? (
                    <Input
                      value={filters[key]}
                      onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                      className="min-w-24 w-full py-1 text-xs font-normal"
                      placeholder="Filter"
                    />
                  ) : kind === "role" ? (
                    <Select
                      className="min-w-24 w-full py-1 text-xs font-normal"
                      value={filters.role}
                      onChange={(role) => setFilters({ ...filters, role })}
                      options={[
                        { value: "", label: "All" },
                        { value: "staff", label: "Staff" },
                        { value: "teacher", label: "Professor" },
                        { value: "student", label: "Student" },
                      ]}
                    />
                  ) : kind === "programme" ? (
                    <Select
                      className="min-w-24 w-full py-1 text-xs font-normal"
                      value={filters.programme}
                      onChange={(programme) => setFilters({ ...filters, programme })}
                      options={[
                        { value: "", label: "All" },
                        ...programmes.map((row) => ({ value: row.name, label: row.name })),
                      ]}
                    />
                  ) : kind === "course" ? (
                    <Select
                      className="min-w-24 w-full py-1 text-xs font-normal"
                      value={filters.course}
                      onChange={(course) => setFilters({ ...filters, course })}
                      options={[
                        { value: "", label: "All" },
                        ...programmes
                          .filter((row) => row.courseCode)
                          .map((row) => ({ value: row.courseCode, label: row.courseCode })),
                      ]}
                    />
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={COLUMNS.length + 1}>
                  No data available in table
                </td>
              </tr>
            ) : (
              data.items.map((user) => (
                <tr key={user.id} className="border-t align-middle text-slate-700">
                  <td className="px-3 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={selected.includes(user.id)}
                      onChange={(e) =>
                        setSelected(e.target.checked ? [...selected, user.id] : selected.filter((id) => id !== user.id))
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{user.eid}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{user.studentId ?? ""}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{personDisplayName(user.firstName, user.lastName)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{user.email}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{roleLabel(user.role)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{user.programme ?? ""}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{user.course ?? ""}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{formatDate(user.createdAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{formatDate(user.lastAccess)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="flex flex-nowrap gap-1.5">
                      <EditIconButton href={`/staff/users/${user.id}/edit`} />
                      <MailIconButton
                        onClick={() => {
                          setMailUser(user);
                          resetMailPanel();
                          setPanel("mail");
                        }}
                      />
                      <DeleteIconButton
                        onClick={async () => {
                          if (
                            !(await confirm(`Delete ${user.eid}?`, {
                              title: "Delete user?",
                              confirmLabel: "Delete",
                              confirmVariant: "danger",
                            }))
                          )
                            return;
                          await api(`/api/users/${user.id}`, { method: "DELETE" });
                          await load();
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

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <p>
          Showing {from} to {to} of {data.total} entries
        </p>
        <div className="flex items-center gap-1">
          <Button
            disabled={page <= 1}
            onClick={() => {
              const p = page - 1;
              setPage(p);
              void load({ page: p });
            }}
          >
            Previous
          </Button>
          {Array.from({ length: pages }, (_, i) => i + 1)
            .slice(0, 8)
            .map((n) => (
              <button
                key={n}
                type="button"
                className={`min-w-8 rounded px-2 py-1 ${n === page ? "bg-[#0e7490] text-white" : "border bg-white"}`}
                onClick={() => {
                  setPage(n);
                  void load({ page: n });
                }}
              >
                {n}
              </button>
            ))}
          <Button
            disabled={page >= pages}
            onClick={() => {
              const p = page + 1;
              setPage(p);
              void load({ page: p });
            }}
          >
            Next
          </Button>
        </div>
      </div>
      {dialog}
    </div>
  );
}
