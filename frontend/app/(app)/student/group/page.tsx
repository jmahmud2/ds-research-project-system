"use client";

/** Student group. The leader types EID, SID, surname, given names, and email for every member, including themselves. */
import { useEffect, useState } from "react";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { ScrollTable, tableClass, tableHeadClass } from "@/components/ScrollTable";
import { useConfirm } from "@/components/ConfirmModal";
import { Button, Input, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { normalizeLastName } from "@/lib/names";
import { groupSizeLabel, type StudyProgramme } from "@/lib/programmes";
import { useSession, type Me } from "@/lib/session";
import type { ProjectGroup } from "@/lib/types";

type Person = { surname: string; givenNames: string; eid: string; studentId: string; email: string };

const emptyPerson = (): Person => ({ surname: "", givenNames: "", eid: "", studentId: "", email: "" });

function programmeForStudent(programmes: StudyProgramme[], user: Me["user"] | undefined) {
  if (!user) return undefined;
  return (
    programmes.find((row) => row.name === user.programme) ??
    programmes.find((row) => row.courseCode === user.course)
  );
}

function sizeHint(link: StudyProgramme | undefined) {
  if (!link?.courseCode) {
    return "Ask staff to set your programme’s course under Programme Management before you form a group.";
  }
  return `${link.courseCode} groups have ${groupSizeLabel(link)} students. Enter EID, SID, surname, given names, and email for every member, including yourself.`;
}

function personFromMe(user: Me["user"]): Person {
  return {
    surname: normalizeLastName(user.lastName),
    givenNames: user.firstName,
    eid: user.eid,
    studentId: user.studentId ?? "",
    email: user.email ?? "",
  };
}

export default function MyGroupPage() {
  const { confirm, dialog } = useConfirm();
  const [group, setGroup] = useState<ProjectGroup | null>(null);
  const me = useSession();
  const [programmes, setProgrammes] = useState<StudyProgramme[]>([]);
  const [name, setName] = useState("");
  const [memberCount, setMemberCount] = useState(5);
  const [members, setMembers] = useState<Person[]>(Array.from({ length: 5 }, emptyPerson));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const link = programmeForStudent(programmes, me?.user);

  async function load() {
    const data = await api<{ group: ProjectGroup | null }>("/api/groups/mine");
    setGroup(data.group);
    if (!data.group && me?.user) {
      const count = programmeForStudent(programmes, me.user)?.groupMin ?? 5;
      setMemberCount(count);
      setMembers([
        personFromMe(me.user),
        ...Array.from({ length: Math.max(0, count - 1) }, emptyPerson),
      ]);
    }
  }

  useEffect(() => {
    api<{ programmes: StudyProgramme[] }>("/api/programmes")
      .then((data) => setProgrammes(data.programmes))
      .catch(() => setProgrammes([]));
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load your group"));
  }, []);

  useEffect(() => {
    if (group || !me?.user || !link) return;
    const count = link.groupMin;
    setMemberCount(count);
    setMembers((rows) => {
      if (rows[0]?.eid) return rows;
      return [personFromMe(me.user), ...Array.from({ length: Math.max(0, count - 1) }, emptyPerson)];
    });
  }, [me, group, link]);

  function setMemberCountAndRows(next: number) {
    setMemberCount(next);
    setMembers((rows) => {
      const lead = rows[0] ?? (me?.user ? personFromMe(me.user) : emptyPerson());
      const rest = rows.slice(1);
      if (rest.length >= next - 1) return [lead, ...rest.slice(0, next - 1)];
      return [lead, ...rest, ...Array.from({ length: next - 1 - rest.length }, emptyPerson)];
    });
  }

  function setMember(index: number, value: Person) {
    setMembers((rows) => rows.map((row, i) => (i === index ? value : row)));
  }

  const leader = me && group && me.user.id === group.leader.id;
  const groupMembers = group?.members ?? [];
  const course = me?.user.course;
  const canPickSize = Boolean(link && link.groupMin !== link.groupMax);
  const sizeOptions = link
    ? Array.from({ length: link.groupMax - link.groupMin + 1 }, (_, i) => String(link.groupMin + i))
    : [];

  return (
    <div className="max-w-5xl">
      <PageCrumb items={["My Group"]} />
      <h1 className="text-2xl font-semibold">My Group</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">{sizeHint(link)}</p>
      {message ? (
        <div className="mb-3">
          <StatusNote tone="ok">{message}</StatusNote>
        </div>
      ) : null}
      {error ? (
        <div className="mb-3">
          <StatusNote tone="err">{error}</StatusNote>
        </div>
      ) : null}

      {group ? (
        <>
          <dl className="mb-4 grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold text-slate-500">Group number</dt>
              <dd className="text-lg">{group.groupNumber || "—"}</dd>
            </div>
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
          {group.ready ? null : (
            <p className="mb-4 text-sm text-slate-600">
              Invitations have been sent. You can apply after every member accepts.
            </p>
          )}
          <ScrollTable>
            <table className={tableClass}>
              <thead className={tableHeadClass}>
                <tr>
                  <th className="px-3 py-2.5 text-left">Name</th>
                  <th className="px-3 py-2.5 text-left">EID</th>
                  <th className="px-3 py-2.5 text-left">SID</th>
                  <th className="px-3 py-2.5 text-left">Email</th>
                  <th className="px-3 py-2.5 text-left">Invitation</th>
                  <th className="px-3 py-2.5 text-left">Role</th>
                </tr>
              </thead>
              <tbody>
                {groupMembers.length === 0 ? (
                  <tr>
                    <td className="px-3 py-8 text-center text-slate-500" colSpan={6}>
                      No data available in table
                    </td>
                  </tr>
                ) : (
                  groupMembers.map((member) => (
                    <tr key={member.id} className="border-t text-slate-700">
                      <td className="px-3 py-2.5">{member.name}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{member.eid}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{member.studentId ?? ""}</td>
                      <td className="break-words px-3 py-2.5">{member.email ?? ""}</td>
                      <td className="px-3 py-2.5">
                        {member.inviteStatus === "pending"
                          ? "Waiting"
                          : member.inviteStatus === "declined"
                            ? "Declined"
                            : "Accepted"}
                      </td>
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
                if (
                  !(await confirm("Remove this group? A waiting application is removed with it.", {
                    title: "Remove this group?",
                    confirmLabel: "Remove group",
                    confirmVariant: "danger",
                  }))
                )
                  return;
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
          className="max-w-xl space-y-6"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            setMessage("");
            try {
              await api("/api/groups", {
                method: "POST",
                body: JSON.stringify({ name, members: members.slice(0, memberCount) }),
              });
              setMessage("Invitations have been sent. You can apply after every member accepts.");
              setName("");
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
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          {canPickSize ? (
            <label className="block">
              <span className="mb-1 block text-sm text-slate-700">Number of members:</span>
              <Select
                value={String(memberCount)}
                onChange={(value) => setMemberCountAndRows(Number(value))}
                options={sizeOptions.map((value) => ({ value, label: value }))}
                className="w-28"
              />
            </label>
          ) : null}
          {members.slice(0, memberCount).map((member, index) => (
            <section key={index} className="space-y-3 border-t border-slate-200 pt-4">
              <h2 className="text-lg font-semibold">{index === 0 ? "You (leader)" : `Member ${index + 1}`}</h2>
              <PersonFields value={member} onChange={(value) => setMember(index, value)} />
            </section>
          ))}
          <Button type="submit" disabled={busy || !course} className="bg-[#22c55e] hover:bg-[#16a34a]">
            {busy ? "Creating…" : "Create Group"}
          </Button>
        </form>
      )}
      {dialog}
    </div>
  );
}

function PersonFields({ value, onChange }: { value: Person; onChange: (value: Person) => void }) {
  return (
    <>
      <label className="block">
        <span className="mb-1 block text-sm text-slate-700">Surname:</span>
        <Input
          value={value.surname}
          onChange={(e) => onChange({ ...value, surname: normalizeLastName(e.target.value) })}
          className="uppercase"
          required
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-slate-700">Given names:</span>
        <Input
          value={value.givenNames}
          onChange={(e) => onChange({ ...value, givenNames: e.target.value })}
          required
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-slate-700">EID:</span>
        <Input value={value.eid} onChange={(e) => onChange({ ...value, eid: e.target.value })} required />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-slate-700">SID:</span>
        <Input
          value={value.studentId}
          onChange={(e) => onChange({ ...value, studentId: e.target.value })}
          required
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-slate-700">Email:</span>
        <Input
          type="email"
          value={value.email}
          onChange={(e) => onChange({ ...value, email: e.target.value })}
          required
        />
      </label>
    </>
  );
}
