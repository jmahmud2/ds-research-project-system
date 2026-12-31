"use client";

/** Bulk user import. Duplicate EIDs are reported per row and skipped. Successful imports return to User Management. */
import { useState } from "react";
import { FileDropZone, StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { SampleDownloadButton } from "@/components/SampleDownloadButton";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { withBasePath } from "@/lib/basePath";
import { isSpreadsheetFile, SPREADSHEET_ACCEPT, SPREADSHEET_HINT } from "@/lib/spreadsheet";

const SAMPLE_CSV = `eid,studentid,givennames,surname,email,role,password,programme,course
wklam2,50000021,Wai Keung,LAM,wklam2-c@my.cityu.edu.hk,student,,MSDS,DSC6002
pstse8,50000022,Pui Shan,TSE,pstse8-c@my.cityu.edu.hk,student,,MSDS,DSC6002
ckleung4,50000023,Chun Kit,LEUNG,ckleung4-c@my.cityu.edu.hk,student,,MSDS,DSC6002
kyma6,50000024,Ka Yan,MA,kyma6-c@my.cityu.edu.hk,student,,MSDS,DSC6002
`;

export default function UploadUsersPage() {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [rowErrors, setRowErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  function assignFile(next: File | null) {
    if (next && !isSpreadsheetFile(next.name)) {
      setError("Please choose a CSV, TSV, Excel (.xls / .xlsx), or OpenDocument (.ods) file.");
      setFile(null);
      return;
    }
    setError("");
    setMessage("");
    setRowErrors([]);
    setFile(next);
  }

  async function upload() {
    if (!file) {
      setError("Choose a spreadsheet file first.");
      return;
    }
    setBusy(true);
    setError("");
    setRowErrors([]);
    try {
      const body = new FormData();
      body.set("file", file);
      const result = await api<{ created: number; errors?: string[]; failed?: { eid: string; reason: string }[] }>(
        "/api/users/import",
        { method: "POST", body, timeoutMs: false },
      );
      const failed = result.failed?.length ?? result.errors?.length ?? 0;
      const created = typeof result.created === "number" ? result.created : 0;
      window.location.assign(withBasePath(`/staff/users?added=${created}&failed=${failed}`));
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-5xl">
      <PageCrumb items={[{ href: "/staff/users", label: "User Management" }, "Upload Users"]} />
      <h1 className="text-2xl font-semibold">Upload Users</h1>
      <p className="mb-5 mt-1 text-sm text-slate-600">
        Import students from a CSV, TSV, Excel (.xls / .xlsx), or OpenDocument (.ods) file. Columns: EID, Student ID, Given names, Surname, email, role, programme, course.
        Programme must match Programme Management. Course must match the course locked to that programme. Term is not in
        the file. It is recorded when you archive that wave. Import Summer students only after Sem B is archived.
        Leave password unused. The default is the Student ID for students and the EID for staff and professors. Each new
        account is emailed login details automatically. After a successful import you return to User Management.
      </p>
      <FileDropZone file={file} onFile={assignFile} busy={busy} accept={SPREADSHEET_ACCEPT} hint={SPREADSHEET_HINT} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy || !file} onClick={() => void upload()}>
          {busy ? "Uploading…" : "Upload"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => window.location.assign(withBasePath("/staff/users"))}
        >
          Cancel
        </Button>
      </div>
      <div className="mt-4">
        <SampleDownloadButton csv={SAMPLE_CSV} filename="sample-users" disabled={busy} />
      </div>
      {error ? (
        <div className="mt-3">
          <StatusNote tone="err">{error}</StatusNote>
        </div>
      ) : null}
      {rowErrors.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-600">
          {rowErrors.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      {message ? (
        <div className="mt-3">
          <StatusNote tone="ok">{message}</StatusNote>
        </div>
      ) : null}
    </div>
  );
}
