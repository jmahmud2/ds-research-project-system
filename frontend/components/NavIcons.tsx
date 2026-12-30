/** Sidebar icons keyed by href so AppShell stays a list of labels. */
import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
      {children}
    </svg>
  );
}

export function navIcon(href: string) {
  if (href === "/dashboard") {
    return (
      <Icon>
        <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
      </Icon>
    );
  }
  if (href.includes("/programmes")) {
    return (
      <Icon>
        <path d="M4 19V6l8-3 8 3v13" />
        <path d="M12 3v16" />
        <path d="M4 19h16" />
      </Icon>
    );
  }
  if (href.includes("/courses")) {
    return (
      <Icon>
        <path d="M6 4h9l5 5v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
        <path d="M14 4v6h6M8 12h8M8 16h6" />
      </Icon>
    );
  }
  if (href.includes("/users")) {
    return (
      <Icon>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 19a6 6 0 0 1 12 0" />
        <circle cx="17" cy="8" r="2.4" />
        <path d="M16 19a5 5 0 0 1 5-4.6" />
      </Icon>
    );
  }
  if (href.includes("/topics") || href === "/staff/applications") {
    return (
      <Icon>
        <path d="M6 4h9l5 5v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
        <path d="M14 4v6h6M8 13h8M8 17h5" />
      </Icon>
    );
  }
  if (href.includes("/quotas")) {
    return (
      <Icon>
        <path d="M8 7h11M8 12h11M8 17h7" />
        <path d="M4 7h.01M4 12h.01M4 17h.01" />
        <circle cx="17.5" cy="17.5" r="3" />
        <path d="M16.4 17.5h2.2M17.5 16.4v2.2" />
      </Icon>
    );
  }
  if (href.includes("/stages")) {
    return (
      <Icon>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </Icon>
    );
  }
  if (href.includes("/manuals")) {
    return (
      <Icon>
        <path d="M7 3h8l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
        <path d="M15 3v5h5M9 13h6M9 17h4" />
      </Icon>
    );
  }
  if (href.includes("/templates")) {
    return (
      <Icon>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </Icon>
    );
  }
  if (href.includes("/logs")) {
    return (
      <Icon>
        <path d="M4 5h16v14H4z" />
        <path d="M4 9h16" />
        <path d="M8 13h5" />
      </Icon>
    );
  }
  if (href.includes("/archives")) {
    return (
      <Icon>
        <path d="M4 7h16v12H4z" />
        <path d="M8 7V5h8v2" />
      </Icon>
    );
  }
  if (href.includes("/accepted")) {
    return (
      <Icon>
        <path d="M12 3 14.5 8l5.5.8-4 3.9.9 5.5L12 16.2 7.1 18.2 8 12.7 4 8.8 9.5 8z" />
      </Icon>
    );
  }
  if (href.includes("/rejected")) {
    return (
      <Icon>
        <circle cx="12" cy="12" r="8" />
        <path d="M9 9l6 6M15 9l-6 6" />
      </Icon>
    );
  }
  if (href.includes("/inbox")) {
    return (
      <Icon>
        <circle cx="12" cy="12" r="8" />
        <path d="m8.5 12 2.5 2.5 4.5-5" />
      </Icon>
    );
  }
  if (href.includes("/invites")) {
    return (
      <Icon>
        <path d="M4 6h16v12H4z" />
        <path d="m4 6 8 7 8-7" />
      </Icon>
    );
  }
  if (href.includes("/group")) {
    return (
      <Icon>
        <circle cx="8" cy="9" r="2.2" />
        <circle cx="16" cy="9" r="2.2" />
        <path d="M4.5 17a3.5 3.5 0 0 1 7 0M12.5 17a3.5 3.5 0 0 1 7 0" />
      </Icon>
    );
  }
  if (href.includes("/apply") || href.includes("/applications")) {
    return (
      <Icon>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </Icon>
    );
  }
  if (href.includes("/mine") || href.includes("/projects")) {
    return (
      <Icon>
        <path d="M4 7h6l2 2h8v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
      </Icon>
    );
  }
  return (
    <Icon>
      <circle cx="12" cy="12" r="8" />
    </Icon>
  );
}
