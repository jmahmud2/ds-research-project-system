"use client";

/** Signed-in chrome. Nav labels follow the role manuals (title case for staff catalog screens). */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { BrandLogo } from "@/components/BrandLogo";
import { navIcon } from "@/components/NavIcons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ViewSwitcher } from "@/components/ViewSwitcher";
import { api } from "@/lib/api";
import { personDisplayName, teacherDisplayName } from "@/lib/names";
import { SessionContext, type Me, type SessionPerson } from "@/lib/session";

const NAV = {
  staff: [
    ["Dashboard", "/dashboard"],
    ["User Management", "/staff/users"],
    ["Programme Management", "/staff/programmes"],
    ["Course Management", "/staff/courses"],
    ["Stage Management", "/staff/stages"],
    ["Supervision Quota", "/staff/quotas"],
    ["Topic Management", "/staff/topics"],
    ["Applications", "/staff/applications"],
    ["Accepted Groups", "/staff/accepted"],
    ["Academic Year", "/staff/archives"],
    ["User Manual Management", "/staff/manuals"],
    ["Email Templates", "/staff/templates"],
    ["Email Log", "/staff/logs"],
  ],
  teacher: [
    ["Dashboard", "/dashboard"],
    ["Topic Management", "/teacher/topics"],
    ["Select Groups", "/teacher/inbox"],
    ["Rejected Groups", "/teacher/rejected"],
    ["Accepted Groups", "/teacher/accepted"],
  ],
  student: [
    ["Dashboard", "/dashboard"],
    ["My Group", "/student/group"],
    ["Invitations", "/student/invites"],
    ["Topics", "/student/topics"],
    ["Apply", "/student/apply"],
    ["My Applications", "/student/applications"],
  ],
};

/** Closed-stage copy. Also unmangles hosts that turned "NEXT STAGE" into "NEXT_PUBLIC_". */
function displayBannerMessage(message: string) {
  if (/NEXT_PUBLIC_/.test(message)) return "The next stage is not yet ready";
  return message;
}

function headerName(user: SessionPerson) {
  return user.role === "teacher"
    ? teacherDisplayName(user.firstName, user.lastName)
    : personDisplayName(user.firstName, user.lastName);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    api<Me & { user: SessionPerson | null; realUser: SessionPerson | null }>("/api/auth/me")
      .then((data) => {
        if (!data.user) {
          router.replace("/");
          return;
        }
        setMe({ ...data, user: data.user, realUser: data.realUser ?? data.user });
      })
      .catch(() => router.replace("/"));
  }, [router]);

  useEffect(() => {
    if (!me) return;
    if (!me.preview) return;
    const blocked =
      pathname.startsWith("/staff") ||
      (me.user.role === "teacher" && pathname.startsWith("/student")) ||
      (me.user.role === "student" && pathname.startsWith("/teacher"));
    if (blocked) router.replace("/dashboard");
  }, [me, pathname, router]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  if (!me) return <div className="p-10 text-slate-500">Loading…</div>;
  const links = NAV[me.user.role];
  const showViewAs = me.realUser.role === "staff";

  return (
    <div className="flex h-screen flex-col overflow-hidden lg:flex-row">
      {menuOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,88vw)] flex-col overflow-y-auto border-r border-teal-100 bg-[#f0fdfa] transition-transform duration-200 lg:static lg:z-0 lg:h-full lg:w-60 lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between gap-2 px-4 py-4">
          <div>
            <BrandLogo className="h-9 w-auto max-w-full" />
            <p className="mt-3 text-base font-bold tracking-tight text-[#0e7490]">DS Research Project System</p>
          </div>
          <button
            type="button"
            className="rounded-md p-2 text-slate-600 hover:bg-teal-100 lg:hidden"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <CloseIcon />
          </button>
        </div>
        {showViewAs ? (
          <div className="border-b border-teal-100 px-4 py-3 lg:hidden">
            <ViewSwitcher me={me} onChange={setMe} />
          </div>
        ) : null}
        <nav className="flex flex-col gap-1 p-2">
          {links.map(([label, href]) => {
            const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[15px] font-medium leading-snug ${
                  active ? "bg-[#0e7490] text-white" : "text-slate-700 hover:bg-teal-100"
                }`}
              >
                {navIcon(href)}
                <span className="min-w-0">{label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-teal-100 bg-white px-3 py-2.5 sm:px-4 lg:px-6 lg:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="shrink-0 rounded-md p-2 text-slate-700 hover:bg-teal-50 lg:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <MenuIcon />
            </button>
            <p className={`min-w-0 truncate text-sm ${me.banner.ready ? "text-slate-700" : "text-red-600"}`}>
              <span className="hidden sm:inline">DS Research Project System </span>
              {displayBannerMessage(me.banner.message)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-sm lg:gap-3">
            {showViewAs ? (
              <div className="hidden lg:block">
                <ViewSwitcher me={me} onChange={setMe} />
              </div>
            ) : null}
            <ThemeToggle />
            <AccountMenu
              name={
                me.preview
                  ? me.user.role === "teacher"
                    ? "Professor preview"
                    : "Student preview"
                  : headerName(me.user)
              }
              onSignOut={async () => {
                try {
                  await api("/api/auth/logout", { method: "POST" });
                } catch {
                  /* login */
                }
                router.replace("/");
              }}
            />
          </div>
        </header>
        <main className="min-h-0 w-full min-w-0 flex-1 overflow-auto p-3 sm:p-4 lg:p-6">
          <SessionContext.Provider value={me}>{children}</SessionContext.Provider>
        </main>
      </div>
    </div>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
