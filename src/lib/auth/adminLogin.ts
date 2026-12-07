export const ADMIN_LOGIN_PATH = "/alo/auth/admin";
export const ADMIN_HOME_PATH = "/dashboard/admin";

/**
 * Where to send an admin after signing in. Only paths inside the admin
 * dashboard are allowed, so a crafted `?callbackUrl=https://evil.example`
 * (or `//evil.example`, `/\evil.example`) can't bounce a fresh admin session
 * to another site.
 */
export function safeAdminCallbackUrl(raw: string | null | undefined): string {
  if (!raw) return ADMIN_HOME_PATH;
  let value = raw.trim();
  try {
    // Accept absolute URLs only if they point back at a relative path once
    // parsed against a dummy origin; anything off-site is rejected below.
    const parsed = new URL(value, "http://local.invalid");
    if (parsed.origin !== "http://local.invalid") return ADMIN_HOME_PATH;
    value = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return ADMIN_HOME_PATH;
  }
  if (value === ADMIN_HOME_PATH || value.startsWith(`${ADMIN_HOME_PATH}/`) || value.startsWith(`${ADMIN_HOME_PATH}?`)) {
    return value;
  }
  return ADMIN_HOME_PATH;
}
