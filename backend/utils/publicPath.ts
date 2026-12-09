/**
 * The API is `/api` on 127.0.0.1:3021 (Next rewrites `/research/api` here),
 * so cookie Path must stay `/`. Isolation is the cookie name.
 */
export const SESSION_COOKIE_NAME = "ds_research.sid";

export function sessionCookiePath(): string {
  return "/";
}
