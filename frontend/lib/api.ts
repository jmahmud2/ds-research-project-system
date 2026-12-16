/**
 * Browser calls go to the same origin (`/research/api` via Next rewrites).
 * Credentials include the session cookie. 401 redirects to the login page.
 */
import { appBasePath } from "./basePath";

function apiBase() {
  if (typeof window !== "undefined") {
    return appBasePath();
  }
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3021";
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type ApiOptions = RequestInit & { timeoutMs?: number | false };

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { timeoutMs, ...init } = options;
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !(init.body instanceof Blob)) {
    headers.set("Content-Type", "application/json");
  }
  const ms = timeoutMs === false ? 0 : (timeoutMs ?? 20_000);
  const signal = init.signal ?? (ms > 0 ? AbortSignal.timeout(ms) : undefined);
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers,
    credentials: "include",
    signal,
  });
  if (res.status === 204) return undefined as T;
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const data = await res.json();
    if (!res.ok) {
      throw new ApiError(res.status, data.error ?? "Request failed");
    }
    return data as T;
  }
  if (!res.ok) throw new ApiError(res.status, "Request failed");
  return (await res.blob()) as T;
}

export async function download(path: string, filename: string) {
  const blob = await api<Blob>(path, { timeoutMs: false });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
