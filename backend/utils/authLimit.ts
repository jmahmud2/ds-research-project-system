/** In-memory 5-failures / 15-minutes limiter for login. Resets when the API process restarts. */
import { AppError } from "./errors.js";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function prune(now: number) {
  if (buckets.size < 500) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function bucketFor(key: string, now: number) {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    const next = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, next);
    return next;
  }
  return current;
}

export function assertAuthLimit(key: string) {
  const now = Date.now();
  prune(now);
  const bucket = buckets.get(key);
  if (bucket && bucket.resetAt > now && bucket.count >= MAX_FAILURES) {
    const minutes = Math.max(1, Math.ceil((bucket.resetAt - now) / 60000));
    throw new AppError(
      429,
      `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      "RATE_LIMITED",
    );
  }
}

export function recordAuthFailure(key: string) {
  const now = Date.now();
  const bucket = bucketFor(key, now);
  bucket.count += 1;
}

export function clearAuthFailures(key: string) {
  buckets.delete(key);
}

export function clientIp(req: { ip?: string; socket?: { remoteAddress?: string } }) {
  return req.ip || req.socket?.remoteAddress || "unknown";
}
