"use client";

/** Change password: New + Re-type only. No complexity rule. */
import Link from "next/link";
import { useState } from "react";
import { StatusNote } from "@/components/FileDropZone";
import { PageCrumb } from "@/components/PageChrome";
import { Button, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { withBasePath } from "@/lib/basePath";

export default function ChangePasswordPage() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="max-w-5xl">
      <PageCrumb items={["Change Password"]} />
      <h1 className="text-2xl font-semibold">Change Password</h1>
      <p className="mt-1 text-sm text-slate-600">
        Type a new password, then type it again. You can skip this and keep using your current password.
      </p>
      <form
        className="mt-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setMessage("");
          if (newPassword !== confirmPassword) {
            setError("New password and re-type do not match.");
            return;
          }
          setBusy(true);
          try {
            await api("/api/auth/change-password", {
              method: "POST",
              body: JSON.stringify({ newPassword, confirmPassword }),
            });
            setNewPassword("");
            setConfirmPassword("");
            setMessage("Your password has been updated.");
            window.location.assign(withBasePath("/dashboard"));
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not change password");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">New Password:</span>
          <Input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Re-type New Password:</span>
          <Input
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </label>
        {error ? <StatusNote tone="err">{error}</StatusNote> : null}
        {message ? <StatusNote tone="ok">{message}</StatusNote> : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy}>
            Submit
          </Button>
          <Link href="/dashboard" className="text-sm text-[#0e7490]">
            Continue without changing
          </Link>
        </div>
      </form>
    </div>
  );
}
