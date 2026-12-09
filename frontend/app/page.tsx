"use client";

/** Login is EID only (not email). Password has no complexity rule. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Input } from "@/components/ui";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [eid, setEid] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    const nextEid = String(form.get("eid") ?? "").trim();
    const nextPassword = String(form.get("password") ?? "");
    setEid(nextEid);
    setPassword(nextPassword);
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ eid: nextEid, password: nextPassword }),
      });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#f0fdfa] p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <form onSubmit={onSubmit} className="w-full max-w-[420px] rounded-xl bg-white px-5 py-8 shadow-[0_8px_30px_rgba(0,0,0,0.08)] sm:px-8 sm:py-10">
        <div className="mb-8 text-center">
          <BrandLogo className="mx-auto h-12 w-auto" />
          <p className="mt-4 text-lg font-medium text-[#0e7490]">DS Research Project System</p>
        </div>
        <div className="mb-4">
          <label htmlFor="eid" className="mb-1 block text-xs text-slate-500">
            EID
          </label>
          <Input id="eid" name="eid" autoComplete="username" value={eid} onChange={(e) => setEid(e.target.value)} />
        </div>
        <div className="mb-6">
          <label htmlFor="password" className="mb-1 block text-xs text-slate-500">
            Password
          </label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}
        <Button className="w-full py-2.5" type="submit">
          Login
        </Button>
        <p className="mt-4 text-center text-sm">
          <Link className="text-[#0e7490] hover:underline" href="/forgot">
            Forgot Password?
          </Link>
        </p>
      </form>
    </div>
  );
}
