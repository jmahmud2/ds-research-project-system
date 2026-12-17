"use client";

/** Pick a programme; the course is filled from Programme Management. */
import { useEffect, useState } from "react";
import { Input, Select } from "@/components/ui";
import { api } from "@/lib/api";
import type { StudyProgramme } from "@/lib/programmes";
import { syncProgrammeCourse } from "@/lib/programmeCourse";

export function TopicAudienceFields({
  programme,
  course,
  onChange,
}: {
  programme: string;
  course: string;
  onChange: (next: { programme: string; course: string }) => void;
}) {
  const [programmes, setProgrammes] = useState<StudyProgramme[]>([]);

  useEffect(() => {
    api<{ programmes: StudyProgramme[] }>("/api/programmes")
      .then((data) => setProgrammes(data.programmes))
      .catch(() => setProgrammes([]));
  }, []);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block">
        <span className="mb-1 block text-sm text-slate-700">Programme:</span>
        <Select
          value={programme}
          onChange={(value) => onChange(syncProgrammeCourse("programme", value, { programme, course }, programmes))}
          options={[
            { value: "", label: "Select programme" },
            ...programmes.map((row) => ({ value: row.name, label: row.name })),
          ]}
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-slate-700">Course:</span>
        <Input value={course} disabled className="bg-slate-100 text-slate-600" />
        <span className="mt-1 block text-xs text-slate-500">Filled from Programme Management.</span>
      </label>
    </div>
  );
}
