"use client";

/** Staff-only “view as”. Preview can browse; write requests are blocked by the API except logout/password. */
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui";
import { api } from "@/lib/api";
import type { Me, Role } from "@/lib/session";

export function ViewSwitcher({ me, onChange }: { me: Me; onChange: (next: Me) => void }) {
  const router = useRouter();
  const role = me.preview ? me.user.role : "staff";

  async function apply(nextRole: Role) {
    const next = await api<Me>("/api/auth/view", {
      method: "POST",
      body: JSON.stringify({ role: nextRole }),
    });
    onChange(next);
    router.replace(`/dashboard?as=${nextRole}`);
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-slate-500">View as</span>
      <Select
        className="w-32"
        value={role}
        onChange={(value) => void apply(value as Role)}
        options={[
          { value: "staff", label: "Staff" },
          { value: "teacher", label: "Professor" },
          { value: "student", label: "Student" },
        ]}
      />
    </label>
  );
}
