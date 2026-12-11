"use client";

/** Student group. The leader lists member EIDs, including their own. Size follows the course. */
import { useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { Button, Input, Textarea } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Me } from "@/lib/session";
import type { ProjectGroup } from "@/lib/types";

function sizeHint(course: string | null | undefined) {
  if (course === "DSC6002") return "DSC6002 groups have exactly 5 students. Include your own EID.";
  if (course === "DSC6022") return "DSC6022 groups have 4 or 5 students. Include your own EID.";
  return "Your course must be DSC6002 or DSC6022 before you can form a group.";
}

export default function MyGroupPage() {
  const [group, setGroup] = useState<ProjectGroup | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState("");
  const [eids, setEids] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [session, data] = await Promise.all([
      api<Me>("/api/auth/me"),
      api<{ group: ProjectGroup | null }>("/api/groups/mine"),
    ]);
    setMe(session);
    setGroup(data.group);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load your group"));
  }, []);

  const leader = me && group && me.user.id === group.leader.id;
  const members = group?.members ?? [];

  return (
    <div className="max-w-5xl">
      <PageCrumb items={["My Group"]} />
      <h1 className="text-2xl font-semibold">My Group</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">{sizeHint(me?.user.course)}</p>
      {message ? <p className="mb-3 text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      {group ? (
        <>
          <dl className="mb-4 grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold text-slate-500">Group name</dt>
              <dd className="text-lg">{group.name}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-slate-500">Programme</dt>
              <dd className="text-lg">{group.programme}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-slate-500">Course</dt>
              <dd className="text-lg">{group.course}</dd>
            </div>
          </dl>
          <ScrollTable>
            <table className={tableClass}>
              <thead className={tableHeadClass}>
                <tr>
                  <th className="px-3 py-2.5 text-left">Name</th>
                  <th className="px-3 py-2.5 text-left">EID</th>
                  <th className="px-3 py-2.5 text-left">Role</th>
                </tr>
              </thead>
              <tbody>
                {members.length === 0 ? (
                  <tr>
                    <td className="px-3 py-8 text-center text-slate-500" colSpan={3}>
                      No data available in table
                    </td>
                  </tr>
                ) : (
                  members.map((member) => (
                    <tr key={member.id} className="border-t text-slate-700">
                      <td className="px-3 py-2.5">{member.name}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{member.eid}</td>
                      <td className="px-3 py-2.5">{member.id === group.leader.id ? "Leader" : "Member"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </ScrollTable>
          {leader ? (
            <Button
              className="mt-4"
              variant="danger"
              onClick={async () => {
                if (!confirm("Remove this group? A waiting application is removed with it.")) return;
                setError("");
                try {
                  await api(`/api/groups/${group.id}`, { method: "DELETE" });
                  setMessage("Group removed.");
                  await load();
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : "Could not remove the group");
                }
              }}
            >
              Remove Group
            </Button>
          ) : (
            <p className="mt-3 text-sm text-slate-600">Only the leader can apply or remove this group.</p>
          )}
        </>
      ) : (
        <form
          className="max-w-xl space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            setMessage("");
            const memberEids = eids.split(/[\s,;]+/).map((value) => value.trim()).filter(Boolean);
            try {
              await api("/api/groups", { method: "POST", body: JSON.stringify({ name, memberEids }) });
              setMessage("Group created. The leader can apply when applications are open.");
              setName("");
              setEids("");
              await load();
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "Could not create the group");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block">
            <span className="mb-1 block text-sm text-slate-700">Group Name:</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-slate-700">Member EIDs:</span>
            <Textarea
              rows={5}
              value={eids}
              placeholder="One EID per line, including your own"
              onChange={(e) => setEids(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={busy} className="bg-[#22c55e] hover:bg-[#16a34a]">
            Create Group
          </Button>
        </form>
      )}
    </div>
  );
}
