import { config } from "./env";

const trimTrailingSlash = (url: string) => url.replace(/\/+$/, "");

/** Public API URL. Inlined at build time and used by the browser. */
export const PUBLIC_API_BASE_URL = trimTrailingSlash(config.NEXT_PUBLIC_BACKEND_API_URL);

/**
 * Optional server-only API URL, e.g. http://aloskill-api:5000/api/v1 when the
 * frontend and the API run on the same Docker network. Server-side fetches
 * (server components, route handlers, server actions, NextAuth) use it so they
 * don't leave the host and come back in through the public domain, which some
 * VPS networks block (hairpin NAT). Read at runtime, so changing it needs only
 * a restart, not a rebuild. Never exposed to the browser.
 */
function readInternalApiBaseUrl(): string | undefined {
  if (typeof window !== "undefined") return undefined;
  const value = process.env["BACKEND_INTERNAL_API_URL"]?.trim();
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("unsupported protocol");
    return trimTrailingSlash(url.toString());
  } catch {
    console.error("BACKEND_INTERNAL_API_URL is not a valid http(s) URL; using NEXT_PUBLIC_BACKEND_API_URL instead.");
    return undefined;
  }
}

/**
 * Base URL for API calls from the current runtime: the internal URL on the
 * server when it is set, otherwise the public URL.
 */
export const API_BASE_URL = readInternalApiBaseUrl() ?? PUBLIC_API_BASE_URL;
