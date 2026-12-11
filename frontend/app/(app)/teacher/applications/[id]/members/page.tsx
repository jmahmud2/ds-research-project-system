"use client";

import { useParams } from "next/navigation";
import { GroupMembersPage } from "@/components/GroupMembersPage";

export default function TeacherApplicationMembersPage() {
  const params = useParams<{ id: string }>();
  return <GroupMembersPage id={params.id} backHref="/teacher/inbox" backLabel="Select Groups" />;
}
