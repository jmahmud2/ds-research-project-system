"use client";

/**
 * Shared form chrome. Primary is department teal.
 * Password fields include a show/hide control. Select menus portal so table overflow does not clip them.
 */
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "success" }) {
  const colors = {
    primary: "bg-[#0e7490] hover:bg-[#155e75] text-white",
    secondary: "bg-white border text-slate-700 hover:bg-slate-50",
    danger: "bg-[#ef5b5b] hover:bg-[#e04848] text-white",
    success: "bg-emerald-600 hover:bg-emerald-700 text-white",
  };
  return (
    <button
      className={`rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50 ${colors[variant]} ${className}`}
      {...props}
    />
  );
}

function PasswordVisibilityIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M3 3l18 18" />
        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
        <path d="M9.9 5.1A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3.2 4.4" />
        <path d="M6.1 6.1C3.7 7.8 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.1-1.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function Input({ className = "", type, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  // Password fields keep an eye icon so the user can show or hide what they typed (login and new-password).
  const [passwordVisible, setPasswordVisible] = useState(false);
  const inputClass = `box-border w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#0e7490] ${className}`;

  if (type === "password") {
    const shown = passwordVisible;
    return (
      <div className="relative">
        <input type={shown ? "text" : "password"} className={`${inputClass} pr-10`} {...props} />
        <button
          type="button"
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 hover:text-[#0e7490]"
          aria-label={shown ? "Hide password" : "Show password"}
          title={shown ? "Hide password" : "Show password"}
          onClick={() => setPasswordVisible((open) => !open)}
        >
          <PasswordVisibilityIcon visible={shown} />
        </button>
      </div>
    );
  }

  return <input type={type} className={inputClass} {...props} />;
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`box-border w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#0e7490] ${className}`}
      {...props}
    />
  );
}

export function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {title ? <h2 className="mb-3 text-lg font-semibold">{title}</h2> : null}
      {children}
    </section>
  );
}

const optionStyle = (active: boolean): CSSProperties => ({
  display: "block",
  width: "100%",
  margin: 0,
  border: "none",
  borderRadius: 6,
  padding: "8px 12px",
  textAlign: "left",
  cursor: "pointer",
  fontSize: 14,
  lineHeight: 1.4,
  backgroundColor: active ? "#0e7490" : "var(--input-bg)",
  color: active ? "#ffffff" : "var(--input-text)",
});

export function Select({
  value,
  onChange,
  options,
  className = "",
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];
  const [menuBox, setMenuBox] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);

  // Menu is portalled to the document so table overflow does not clip it.
  // Height follows remaining viewport space, not the table cell.
  function placeMenu() {
    const el = trigger.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 4;
    const edge = 8;
    const spaceBelow = window.innerHeight - rect.bottom - gap - edge;
    const spaceAbove = rect.top - gap - edge;
    const openDown = spaceBelow >= 140 || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(96, openDown ? spaceBelow : spaceAbove);
    const width = Math.max(rect.width, 160);
    const left = Math.min(Math.max(edge, rect.left), Math.max(edge, window.innerWidth - width - edge));
    setMenuBox({
      top: openDown ? rect.bottom + gap : rect.top - gap - maxHeight,
      left,
      width,
      maxHeight,
    });
  }

  useLayoutEffect(() => {
    if (!open) {
      setMenuBox(null);
      return;
    }
    placeMenu();
    function onReposition() {
      placeMenu();
    }
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (root.current?.contains(target) || menu.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((next) => !next)}
        style={{
          ...optionStyle(false),
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          border: "1px solid var(--border)",
          borderRadius: 6,
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {selected?.label ?? "Select"}
        </span>
        <span style={{ marginLeft: 8, color: "var(--muted)" }}>▾</span>
      </button>
      {open && menuBox && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menu}
              role="listbox"
              style={{
                position: "fixed",
                zIndex: 200,
                top: menuBox.top,
                left: menuBox.left,
                width: menuBox.width,
                maxHeight: menuBox.maxHeight,
                overflow: "auto",
                padding: 4,
                borderRadius: 8,
                border: "1px solid var(--border)",
                backgroundColor: "var(--input-bg)",
                boxShadow: "0 10px 24px rgba(0,0,0,0.18)",
              }}
            >
              {options.map((option) => {
                const active = option.value === value;
                return (
                  <button
                    key={option.value || "empty"}
                    type="button"
                    role="option"
                    aria-selected={active}
                    style={optionStyle(active)}
                    onMouseEnter={(event) => {
                      if (!active) {
                        event.currentTarget.style.backgroundColor = "var(--surface-2)";
                      }
                    }}
                    onMouseLeave={(event) => {
                      event.currentTarget.style.backgroundColor = active ? "#0e7490" : "var(--input-bg)";
                    }}
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
