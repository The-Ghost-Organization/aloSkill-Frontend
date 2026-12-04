import { config } from "@/config/env";
import { DEFAULT_SITE_SETTINGS, SITE_SETTINGS_CACHE_TAG, sanitizeSiteSettings, type SiteSettings } from "./siteSettings";

const API_BASE_URL = config.NEXT_PUBLIC_BACKEND_API_URL.replace(/\/+$/, "");

/**
 * Reads the public site settings for layouts and metadata. Cached for a
 * minute and revalidated immediately when an admin saves. Never throws: if
 * the API is down the site renders with the defaults.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const response = await fetch(`${API_BASE_URL}/settings/public`, {
      next: { revalidate: 60, tags: [SITE_SETTINGS_CACHE_TAG] },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return { ...DEFAULT_SITE_SETTINGS };
    const payload = (await response.json()) as { data?: unknown };
    return sanitizeSiteSettings(payload.data);
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}
