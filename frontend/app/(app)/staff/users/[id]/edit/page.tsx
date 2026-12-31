"use client";

/** Edit one account. Programme and course stay locked to the Programme Management pair. */
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageCrumb } from "@/components/PageChrome";
import { Button, Input, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { StudyProgramme } from "@/lib/programmes";
import { syncProgrammeCourse } from "@/lib/programmeCourse";

type User = {
  id: number;
  eid: string;
  studentId: string | null;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  programme: string | null;
  course: string | null;
  term: string | null;
  termLabel?: string;
  password?: string;
};

export default function EditUserPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [programmes, setProgrammes] = useState<StudyProgramme[]>([]);

  useEffect(() => {
    api<{ user: User }>(`/api/users/${params.id}`).then((data) => setUser(data.user));
    api<{ programmes: StudyProgramme[] }>("/api/programmes")
      .then((data) => setProgrammes(data.programmes))
      .catch(() => setProgrammes([]));
  }, [params.id]);

  if (!user) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="max-w-3xl">
      <PageCrumb items={[{ href: "/staff/users", label: "User Management" }, "Edit User"]} />
      <h1 className="text-2xl font-semibold">Edit User</h1>
      <form
        className="mt-4 grid gap-3 md:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api(`/api/users/${user.id}`, {
              method: "PATCH",
              body: JSON.stringify({
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                studentId: user.role === "student" ? user.studentId : null,
                role: user.role,
                password: user.password || undefined,
                programme: user.role === "student" ? user.programme : null,
                course: user.role === "student" ? user.course : null,
              }),
            });
            router.push("/staff/users");
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not save");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block">EID</span>
          <Input value={user.eid} disabled />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block">Student ID</span>
          <Input
            value={user.studentId ?? ""}
            disabled={user.role !== "student"}
            className={user.role !== "student" ? "bg-slate-100 text-slate-500" : undefined}
            onChange={(e) => setUser({ ...user, studentId: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block">Given names</span>
          <Input value={user.firstName} onChange={(e) => setUser({ ...user, firstName: e.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block">Surname</span>
          <Input
            value={user.lastName}
            onChange={(e) => setUser({ ...user, lastName: e.target.value.toUpperCase() })}
          />
        </label>
        <label className="block text-sm md:col-span-2">
          <span className="mb-1 block">Email</span>
          <Input type="email" value={user.email} onChange={(e) => setUser({ ...user, email: e.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block">Password</span>
          <Input
            type="password"
            value={user.password ?? ""}
            onChange={(e) => setUser({ ...user, password: e.target.value })}
          />
          <span className="mt-1 block text-xs text-slate-500">Leave blank to keep the current password.</span>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block">Role</span>
          <Select
            value={user.role}
            onChange={(role) =>
              setUser({
                ...user,
                role,
                programme: role === "student" ? user.programme ?? programmes[0]?.name ?? null : null,
                course:
                  role === "student"
                    ? syncProgrammeCourse(
                        "programme",
                        user.programme ?? programmes[0]?.name ?? "",
                        {
                          programme: user.programme ?? "",
                          course: user.course ?? "",
                        },
                        programmes,
                      ).course
                    : null,
              })
            }
            options={[
              { value: "staff", label: "Staff" },
              { value: "teacher", label: "Professor" },
              { value: "student", label: "Student" },
            ]}
          />
        </label>
        {user.role === "student" ? (
          <>
            <label className="block text-sm">
              <span className="mb-1 block">Programme</span>
              <Select
                value={user.programme ?? programmes[0]?.name ?? ""}
                onChange={(programme) =>
                  setUser({
                    ...user,
                    ...syncProgrammeCourse(
                      "programme",
                      programme,
                      {
                        programme: user.programme ?? "",
                        course: user.course ?? "",
                      },
                      programmes,
                    ),
                  })
                }
                options={programmes.map((row) => ({
                  value: row.name,
                  label: row.name,
                }))}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block">Course</span>
              <Input value={user.course ?? ""} disabled className="bg-slate-100 text-slate-600" />
              <span className="mt-1 block text-xs text-slate-500">Filled from Programme Management.</span>
            </label>
          </>
        ) : null}
        {error ? <p className="md:col-span-2 text-sm text-red-600">{error}</p> : null}
        <div className="md:col-span-2 flex gap-2">
          <Button type="submit" disabled={busy}>
            Save
          </Button>
          <Button type="button" variant="secondary" onClick={() => router.push("/staff/users")}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
