import { headers } from "next/headers";
import { clientIpFrom } from "./loginRateLimit";

/**
 * Headers that tell the API who the real visitor is. Sign-in, sign-up and
 * token refresh calls go from this Next.js server to the API, so without them
 * the API sees this server's address for everyone and its per-IP login limit
 * becomes one shared bucket for the whole site.
 *
 * Only sent when INTERNAL_API_KEY is set (same value on the API); the API
 * ignores the forwarded values without it. Server-only: never NEXT_PUBLIC_.
 */
export async function forwardedClientHeaders(
  source?: Record<string, string | string[] | undefined> | Headers
): Promise<Record<string, string>> {
  const key = process.env["INTERNAL_API_KEY"];
  if (!key) return {};

  let bag = source;
  if (!bag) {
    try {
      bag = await headers();
    } catch {
      // Outside a request (e.g. build time): nothing to forward.
      return {};
    }
  }

  const ip = clientIpFrom(bag);
  if (ip === "unknown") return {};

  const userAgent = bag instanceof Headers ? bag.get("user-agent") : bag["user-agent"];
  const ua = Array.isArray(userAgent) ? userAgent[0] : userAgent;

  return {
    "x-internal-key": key,
    "x-client-ip": ip,
    ...(ua ? { "x-client-user-agent": ua.slice(0, 500) } : {}),
  };
}
