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

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !(options.body instanceof Blob)) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${apiBase()}${path}`, {
    ...options,
    headers,
    credentials: "include",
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
  const blob = await api<Blob>(path);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
