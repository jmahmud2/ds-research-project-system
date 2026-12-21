"use client";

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
