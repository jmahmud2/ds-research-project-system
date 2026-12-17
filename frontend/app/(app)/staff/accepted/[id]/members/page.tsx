"use client";

import { useParams } from "next/navigation";
import { GroupMembersPage } from "@/components/GroupMembersPage";

export default function StaffAcceptedMembersPage() {
  const params = useParams<{ id: string }>();
  return (
    <GroupMembersPage id={params.id} backHref="/staff/accepted" backLabel="Accepted Groups" canEditGroupNumber />
  );
}
