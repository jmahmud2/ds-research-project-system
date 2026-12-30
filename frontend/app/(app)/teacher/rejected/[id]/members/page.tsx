"use client";

/** Professor members drill-down. Official group numbers are staff-only, so they are hidden here. */
import { useParams } from "next/navigation";
import { GroupMembersPage } from "@/components/GroupMembersPage";

export default function TeacherRejectedMembersPage() {
  const params = useParams<{ id: string }>();
  return <GroupMembersPage id={params.id} backHref="/teacher/rejected" backLabel="Rejected Groups" />;
}