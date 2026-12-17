"use client";

/** Staff enter an official group number. Saves on blur or Enter. Students and professors only see the value. */
import { useEffect, useState } from "react";
import { Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

export async function saveGroupNumber(groupId: number, groupNumber: string) {
  const data = await api<{ group: { groupNumber: string | null } }>(`/api/groups/${groupId}/number`, {
    method: "PATCH",
    body: JSON.stringify({ groupNumber }),
  });
  return data.group.groupNumber;
}

export function GroupNumberField({
  groupId,
  value,
  onSaved,
}: {
  groupId: number;
  value: string | null | undefined;
  onSaved: (groupNumber: string | null) => void;
}) {
  const [text, setText] = useState(value ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setText(value ?? "");
  }, [value]);

  async function save() {
    const next = text.trim();
    if (next === (value ?? "").trim()) return;
    setBusy(true);
    setError("");
    try {
      const saved = await saveGroupNumber(groupId, next);
      onSaved(saved);
      setText(saved ?? "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save the group number");
      setText(value ?? "");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-[7rem]">
      <Input
        value={text}
        disabled={busy}
        aria-label="Group number"
        placeholder="Number"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          void save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
