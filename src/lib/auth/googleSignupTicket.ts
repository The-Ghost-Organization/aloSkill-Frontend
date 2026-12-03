import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Server-only helper for the "complete your Google sign-up" step.
 *
 * When someone signs in with Google for the first time we still need their
 * phone number and gender. NextAuth hands us Google's signed ID token in the
 * signIn callback; we seal it (AES-256-GCM, key derived from NEXTAUTH_SECRET)
 * into a short-lived ticket, send the user to /auth/google-complete, and open
 * it again when they submit the form. The API re-verifies the ID token with
 * Google, so the ticket only carries it — it never grants access by itself.
 */

const TICKET_TTL_MS = 15 * 60 * 1000;

export interface GoogleSignupTicket {
  idToken: string;
  email: string;
  name: string;
  picture: string | null;
  exp: number;
}

const key = (): Buffer => {
  const secret = process.env["NEXTAUTH_SECRET"];
  if (!secret) throw new Error("NEXTAUTH_SECRET is required for Google sign-up tickets.");
  return createHash("sha256").update(`google-signup-ticket:${secret}`).digest();
};

export const sealGoogleSignupTicket = (data: Omit<GoogleSignupTicket, "exp">): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const payload: GoogleSignupTicket = { ...data, exp: Date.now() + TICKET_TTL_MS };
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
};

/** Returns the ticket contents, or null if it is forged, corrupted or expired. */
export const openGoogleSignupTicket = (
  ticket: string | null | undefined
): GoogleSignupTicket | null => {
  if (!ticket || ticket.length > 8192) return null;
  try {
    const raw = Buffer.from(ticket, "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString(
      "utf8"
    );
    const payload = JSON.parse(json) as GoogleSignupTicket;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    if (typeof payload.idToken !== "string" || typeof payload.email !== "string") return null;
    return payload;
  } catch {
    return null;
  }
};
