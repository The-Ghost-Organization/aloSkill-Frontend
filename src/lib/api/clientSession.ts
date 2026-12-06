/**
 * Browser-side access token for API calls.
 *
 * next-auth's getSession() makes an HTTP request to /api/auth/session every
 * time it is called, so calling it before every API request doubled the
 * number of round trips (a page that loads five lists made ten requests).
 * This keeps the token for a short time and shares one in-flight lookup
 * between requests that start together.
 *
 * Safe to cache for 30 seconds: the NextAuth jwt callback refreshes the
 * access token once it is within 60 seconds of expiring, so a token handed
 * out here is always valid for longer than it is cached.
 */
const TOKEN_TTL_MS = 30_000;

let cached: { token: string; at: number } | null = null;
let inFlight: Promise<string | undefined> | null = null;

export async function getClientAccessToken(): Promise<string | undefined> {
  if (typeof window === "undefined") return undefined;
  if (cached && Date.now() - cached.at < TOKEN_TTL_MS) return cached.token;
  if (inFlight) return inFlight;

  inFlight = (async () => {
    try {
      const { getSession } = await import("next-auth/react");
      const session = await getSession();
      const token = session?.accessToken ?? undefined;
      // Only a signed-in result is cached. A signed-out result is asked again
      // next time, so a request made right after signing in carries the token.
      cached = token ? { token, at: Date.now() } : null;
      return token;
    } catch {
      return undefined;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** Forget the cached token, for example after sign-in, sign-out or a 401. */
export function clearClientAccessToken(): void {
  cached = null;
}
