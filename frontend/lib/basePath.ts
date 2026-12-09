/**
 * Public URL prefix. Must match `basePath` in next.config.ts.
 */
export function appBasePath(): string {
  const raw = process.env.NEXT_PUBLIC_BASE_PATH;
  if (raw === undefined || raw === null) return "/research";
  return raw.replace(/\/$/, "");
}

export function withBasePath(path: string) {
  const base = appBasePath();
  if (!path || path === "/") return base || "/";
  const normalised = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalised}`;
}
