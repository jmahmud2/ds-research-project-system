"use client";

/** Centered confirm dialog. Replaces window.confirm so the message is not a browser pop-up. */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui";

export function useConfirm() {
  const [state, setState] = useState<{
    title: string;
    message: ReactNode;
    confirmLabel: string;
    confirmVariant: "primary" | "danger" | "success";
    requireText?: string;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const confirm = useCallback(
    (
      message: ReactNode,
      options?: {
        title?: string;
        confirmLabel?: string;
        confirmVariant?: "primary" | "danger" | "success";
        requireText?: string;
      },
    ) =>
      new Promise<boolean>((resolve) => {
        setState({
          title: options?.title ?? "Please confirm",
          message,
          confirmLabel: options?.confirmLabel ?? "OK",
          confirmVariant: options?.confirmVariant ?? "primary",
          requireText: options?.requireText,
          resolve,
        });
      }),
    [],
  );

  const dialog = state ? (
    <ConfirmModal
      title={state.title}
      confirmLabel={state.confirmLabel}
      confirmVariant={state.confirmVariant}
      requireText={state.requireText}
      onConfirm={() => {
        state.resolve(true);
        setState(null);
      }}
      onCancel={() => {
        state.resolve(false);
        setState(null);
      }}
    >
      {state.message}
    </ConfirmModal>
  ) : null;

  return { confirm, dialog };
}

export function ConfirmModal({
  title,
  children,
  confirmLabel = "OK",
  cancelLabel = "Cancel",
  confirmVariant = "primary",
  requireText,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "primary" | "danger" | "success";
  requireText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onCancel]);

  if (typeof document === "undefined") return null;

  const canConfirm = !requireText || typed === requireText;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close" onClick={onCancel} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="relative z-[81] w-full max-w-md rounded-xl border p-5 shadow-xl"
        style={{
          background: "var(--surface)",
          color: "var(--foreground)",
          borderColor: "var(--border)",
        }}
      >
        <h2 id="confirm-modal-title" className="text-lg font-semibold">
          {title}
        </h2>
        <div className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          {children}
        </div>
        {requireText ? (
          <label className="mt-3 block text-sm">
            <span className="mb-1 block" style={{ color: "var(--muted)" }}>
              Type {requireText} to confirm
            </span>
            <input
              autoFocus
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className="w-full rounded-md border px-3 py-2"
              style={{ borderColor: "var(--border)", background: "var(--surface)", color: "var(--foreground)" }}
            />
          </label>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button type="button" variant={confirmVariant} disabled={!canConfirm} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
