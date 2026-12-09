/**
 * Per-visitor limit on admin sign-in attempts, kept in this Next.js server's
 * memory. The API sees every login coming from this server, so it can only
 * limit per email; this adds the per-IP limit it can't do. One Next.js
 * container runs in production, so in-memory state is enough there.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const MAX_TRACKED = 10_000;

const attempts = new Map<string, number[]>();

type HeaderBag = Record<string, string | string[] | undefined> | Headers | undefined;

const header = (headers: HeaderBag, name: string): string | undefined => {
  if (!headers) return undefined;
  if (headers instanceof Headers) return headers.get(name) ?? undefined;
  const value = headers[name];
  return Array.isArray(value) ? value[0] : value;
};

/**
 * The visitor's address as set by our reverse proxy. X-Real-IP is written by
 * the proxy itself; for X-Forwarded-For the last entry is the one the proxy
 * appended (earlier entries can be typed in by the client).
 */
export function clientIpFrom(headers: HeaderBag): string {
  const realIp = header(headers, "x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = header(headers, "x-forwarded-for");
  const last = forwarded?.split(",").map(part => part.trim()).filter(Boolean).pop();
  return last || "unknown";
}

/** Records an attempt; returns false when this IP is over the limit. */
export function takeAdminLoginAttempt(ip: string, now = Date.now()): boolean {
  const recent = (attempts.get(ip) ?? []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    attempts.set(ip, recent);
    return false;
  }
  recent.push(now);
  attempts.delete(ip);
  attempts.set(ip, recent);
  // Drop the oldest entries so a flood of addresses can't grow memory forever.
  while (attempts.size > MAX_TRACKED) {
    const oldest = attempts.keys().next().value;
    if (oldest === undefined) break;
    attempts.delete(oldest);
  }
  return true;
}

/** A successful sign-in clears that IP's count. */
export function resetAdminLoginAttempts(ip: string): void {
  attempts.delete(ip);
}
