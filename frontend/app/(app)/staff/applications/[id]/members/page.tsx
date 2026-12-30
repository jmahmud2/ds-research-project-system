"use client";

/** Staff application members. Official group number can be set here. */
import { useParams } from "next/navigation";
import { GroupMembersPage } from "@/components/GroupMembersPage";

export default function StaffApplicationMembersPage() {
  const params = useParams<{ id: string }>();
  return (
    <GroupMembersPage id={params.id} backHref="/staff/applications" backLabel="Applications" canEditGroupNumber />
  );
}
