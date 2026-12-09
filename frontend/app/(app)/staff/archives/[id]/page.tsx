"use client";

/** One archived term: accepted groups, their members, topic, and supervisor. */
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DownloadButton } from "@/components/DownloadButton";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { api } from "@/lib/api";

type Archive = { id: number; label: string; academicYear: string; termLabel: string };
type RecordRow = {
  id: number;
  groupName: string;
  course: string;
  programme: string;
  topicTitle: string;
  supervisorName: string;
  leaderName: string;
  members: string;
  decidedAt: string | null;
};

export default function ArchiveDetailPage() {
  const params = useParams<{ id: string }>();
  const [archive, setArchive] = useState<Archive | null>(null);
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ archive: Archive }>(`/api/archives/${params.id}`)
      .then((data) => setArchive(data.archive))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load archive"));
    api<{ records: RecordRow[] }>(`/api/archives/${params.id}/records`)
      .then((data) => setRows(data.records))
      .catch(() => setRows([]));
  }, [params.id]);

  return (
    <div className="space-y-4">
      <PageCrumb
        items={[{ href: "/staff/archives", label: "Archives" }, archive?.label ?? "Archive"]}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">{archive?.label ?? "Archive"}</h1>
        {archive ? (
          <DownloadButton
            csv={{ path: `/api/archives/${archive.id}/export?format=csv`, filename: `${archive.label}.csv` }}
            xlsx={{ path: `/api/archives/${archive.id}/export?format=xlsx`, filename: `${archive.label}.xlsx` }}
          />
        ) : null}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <ScrollTable>
        <table className={tableClass}>
          <thead className={tableHeadClass}>
            <tr>
              <th className="px-3 py-2.5 text-left">Group</th>
              <th className="px-3 py-2.5 text-left">Course</th>
              <th className="px-3 py-2.5 text-left">Members</th>
              <th className="px-3 py-2.5 text-left">Topic</th>
              <th className="px-3 py-2.5 text-left">Supervisor</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-slate-500" colSpan={5}>
                  No data available in table
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-t align-top text-slate-700">
                  <td className="px-3 py-2.5">
                    {row.groupName}
                    <div className="text-xs text-slate-500">Leader {row.leaderName}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {row.course}
                    <div className="text-xs text-slate-500">{row.programme}</div>
                  </td>
                  <td className="max-w-sm px-3 py-2.5 text-sm">{row.members}</td>
                  <td className="px-3 py-2.5">{row.topicTitle}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{row.supervisorName}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollTable>
    </div>
  );
}
