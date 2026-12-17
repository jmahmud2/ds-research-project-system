"use client";

/** Forgot password: lookup by EID, then send the default password. */
import Link from "next/link";
import { useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusNote } from "@/components/FileDropZone";
import { Button, Input } from "@/components/ui";
import { api } from "@/lib/api";

export default function ForgotPage() {
  const [eid, setEid] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f0fdfa] p-4">
      <form
        className="w-full max-w-sm space-y-3 rounded-xl bg-white p-8 shadow"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setBusy(true);
          try {
            await api("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ eid }) });
            setMessage("If this EID exists, a new password was emailed.");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        <BrandLogo className="mx-auto mb-4 h-12 w-auto" />
        <h1 className="text-lg font-semibold">Forgot password</h1>
        <Input placeholder="EID" value={eid} onChange={(e) => setEid(e.target.value)} />
        {error ? <StatusNote tone="err">{error}</StatusNote> : null}
        {message ? <StatusNote tone="ok">{message}</StatusNote> : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Sending…" : "Send new password"}
        </Button>
        <Link className="block text-center text-sm text-[#0e7490]" href="/">
          Back to login
        </Link>
      </form>
    </div>
  );
}
