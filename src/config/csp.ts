/**
 * Single source of truth for the Content-Security-Policy `connect-src`
 * directive. Used by next.config.ts (public pages, /api) and src/proxy.ts
 * (signed-in pages), so both always allow the same origins.
 *
 * The backend origins are derived from NEXT_PUBLIC_BACKEND_BASE_URL and
 * NEXT_PUBLIC_BACKEND_API_URL, including the matching ws:/wss: origin that
 * Socket.IO's websocket transport needs. Changing the backend URL env is
 * enough; nothing here has to be edited.
 */

type CspEnv = {
  NODE_ENV: string;
  NEXT_PUBLIC_BACKEND_BASE_URL?: string | undefined;
  NEXT_PUBLIC_BACKEND_API_URL?: string | undefined;
};

/** Third-party endpoints the browser calls directly (fetch, XHR, tus uploads, workers). */
const THIRD_PARTY_CONNECT_ORIGINS = [
  "https://accounts.google.com", // Google sign-in
  "https://video.bunnycdn.com", // Bunny Stream tus uploads
  "https://assets.mediadelivery.net", // Bunny player script assets
  "https://sg.storage.bunnycdn.com", // Bunny storage (legacy direct file URLs)
  "https://aloskill-pull-zone-7.b-cdn.net", // Bunny pull zone (books, attachments)
  "https://alo-pull-zone.b-cdn.net", // Bunny pull zone (older uploads)
  "https://unpkg.com", // pdf.js worker
];

/** Local backend origins, only allowed outside production. */
const DEV_CONNECT_ORIGINS = [
  "http://localhost:5000",
  "ws://localhost:5000",
  "http://127.0.0.1:5000",
  "ws://127.0.0.1:5000",
];

/** Returns the http(s) origin of a URL and its ws(s) counterpart, or [] if it isn't a valid http(s) URL. */
export function originsWithWebSocket(rawUrl: string | undefined): string[] {
  if (!rawUrl) return [];
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return [];
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return [];
  const wsProtocol = url.protocol === "https:" ? "wss:" : "ws:";
  return [url.origin, `${wsProtocol}//${url.host}`];
}

export function buildConnectSrc(env: CspEnv): string {
  const sources = new Set<string>([
    "'self'",
    ...originsWithWebSocket(env.NEXT_PUBLIC_BACKEND_BASE_URL),
    ...originsWithWebSocket(env.NEXT_PUBLIC_BACKEND_API_URL),
    ...THIRD_PARTY_CONNECT_ORIGINS,
    ...(env.NODE_ENV === "production" ? [] : DEV_CONNECT_ORIGINS),
    "blob:",
  ]);
  return `connect-src ${[...sources].join(" ")}`;
}
