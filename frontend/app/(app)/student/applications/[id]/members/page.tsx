"use client";

/** Student view of their group. They can see a saved official number; they cannot edit it. */
import { useParams } from "next/navigation";
import { GroupMembersPage } from "@/components/GroupMembersPage";

export default function StudentApplicationMembersPage() {
  const params = useParams<{ id: string }>();
  return (
    <GroupMembersPage
      id={params.id}
      backHref="/student/applications"
      backLabel="My Applications"
      showGroupNumber
    />
  );
}
