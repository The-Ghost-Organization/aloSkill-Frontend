import { API_BASE_URL } from "@/config/apiUrl";
import {
  APPEARANCE_CACHE_TAG,
  DEFAULT_APPEARANCE,
  sanitizeAppearance,
  type SiteAppearance,
} from "./appearance";


/**
 * Reads the site appearance for the root layout. Cached for 5 minutes and
 * revalidated immediately when an admin saves (tag APPEARANCE_CACHE_TAG).
 * Never throws: if the API is down the site renders with the defaults.
 */
export async function getSiteAppearance(): Promise<SiteAppearance> {
  try {
    const response = await fetch(`${API_BASE_URL}/appearance`, {
      next: { revalidate: 300, tags: [APPEARANCE_CACHE_TAG] },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return DEFAULT_APPEARANCE;
    const payload = (await response.json()) as { data?: unknown };
    return sanitizeAppearance(payload.data);
  } catch {
    return DEFAULT_APPEARANCE;
  }
}
