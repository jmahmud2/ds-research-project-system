"use client";

/** Edit one account. Programme and course are independent dropdowns from the staff catalogs. */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Input, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { StudyCourse } from "@/lib/courses";
import type { StudyProgramme } from "@/lib/programmes";

type User = {
  id: number;
  eid: string;
  studentId: string | null;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  department: string;
  programme: string | null;
  course: string | null;
  password?: string;
};

export default function EditUserPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [departments, setDepartments] = useState<string[]>(["Data Science"]);
  const [programmes, setProgrammes] = useState<StudyProgramme[]>([]);
  const [courses, setCourses] = useState<StudyCourse[]>([]);

  useEffect(() => {
    api<{ user: User }>(`/api/users/${params.id}`).then((data) =>
      setUser({
        ...data.user,
        department: data.user.department || "",
      }),
    );
    api<{ departments: { name: string }[] }>("/api/departments")
      .then((data) => {
        const names = data.departments.map((row) => row.name);
        setDepartments(names.length ? names : ["Data Science"]);
      })
      .catch(() => setDepartments(["Data Science"]));
    api<{ programmes: StudyProgramme[] }>("/api/programmes")
      .then((data) => setProgrammes(data.programmes))
      .catch(() => setProgrammes([]));
    api<{ courses: StudyCourse[] }>("/api/courses")
      .then((data) => setCourses(data.courses))
      .catch(() => setCourses([]));
  }, [params.id]);

  if (!user) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="max-w-3xl">
      <nav className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium text-slate-800">DS Research Project System</span>
        <span className="text-slate-300">|</span>
        <Link href="/staff/users" className="text-[#0e7490]">
          User Management
        </Link>
        <span className="text-slate-400">&gt;</span>
        <span className="text-[#0e7490]">Edit User</span>
      </nav>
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
                department: user.role === "teacher" ? user.department.trim() : "",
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
                department:
                  role === "teacher"
                    ? user.department || (departments.includes("Data Science") ? "Data Science" : departments[0] ?? "")
                    : "",
                programme: role === "student" ? user.programme ?? programmes[0]?.name ?? null : null,
                course: role === "student" ? user.course ?? courses[0]?.code ?? null : null,
              })
            }
            options={[
              { value: "staff", label: "Staff" },
              { value: "teacher", label: "Professor" },
              { value: "student", label: "Student" },
            ]}
          />
        </label>
        {user.role === "teacher" ? (
          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block">Department</span>
            <Select
              value={user.department}
              onChange={(department) => setUser({ ...user, department })}
              options={[
                ...(user.department && !departments.includes(user.department)
                  ? [{ value: user.department, label: user.department }]
                  : []),
                ...departments.map((department) => ({ value: department, label: department })),
              ]}
            />
          </label>
        ) : null}
        {user.role === "student" ? (
          <>
            <label className="block text-sm">
              <span className="mb-1 block">Programme</span>
              <Select
                value={user.programme ?? programmes[0]?.name ?? ""}
                onChange={(programme) => setUser({ ...user, programme })}
                options={programmes.map((row) => ({ value: row.name, label: row.name }))}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block">Course</span>
              <Select
                value={user.course ?? courses[0]?.code ?? ""}
                onChange={(course) => setUser({ ...user, course })}
                options={courses.map((row) => ({ value: row.code, label: row.code }))}
              />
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
