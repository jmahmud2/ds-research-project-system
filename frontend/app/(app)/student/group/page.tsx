"use client";

/** Student group. The leader lists member EIDs, including their own. Size follows the course. */
import { useEffect, useState } from "react";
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

  return (
    <div className="max-w-3xl space-y-4">
      <p className="text-sm text-slate-500">
        DS Research Project System <span className="text-[#0e7490]">My group</span>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">My group</h1>
        <p className="mt-1 text-sm text-slate-600">{sizeHint(me?.user.course)}</p>
      </div>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {group ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold">{group.name}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {group.programme} · {group.course}. Leader {group.leader.name} ({group.leader.eid}).
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {group.members.map((member) => (
              <li key={member.id}>
                {member.name} ({member.eid})
              </li>
            ))}
          </ul>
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
              Remove group
            </Button>
          ) : (
            <p className="mt-3 text-sm text-slate-600">Only the leader can apply or remove this group.</p>
          )}
        </section>
      ) : (
        <form
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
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
          <label className="block text-sm">
            <span className="mb-1 block">Group name</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block">Member EIDs</span>
            <Textarea
              rows={5}
              value={eids}
              placeholder="One EID per line, including your own"
              onChange={(e) => setEids(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={busy}>
            Create group
          </Button>
        </form>
      )}
    </div>
  );
}
