"use server";

import { updateTag } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { apiClient } from "@/lib/api/client";
import {
  SITE_SETTINGS_CACHE_TAG,
  sanitizeSiteSettings,
  type SiteSettings,
} from "@/lib/site-settings/siteSettings";

type Result = { success: true; data: SiteSettings; message: string } | { success: false; message: string };

const authHeader = async (): Promise<Record<string, string> | null> => {
  const session = await getServerSession(authOptions);
  return session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : null;
};

/** Loads the current settings for the admin form (admin-only endpoint, never cached). */
export async function loadSiteSettings(): Promise<Result> {
  const headers = await authHeader();
  if (!headers) return { success: false, message: "Your session has expired. Please sign in again." };
  const response = await apiClient.get<SiteSettings>("/settings/admin", headers);
  if (!response.success || !response.data) {
    return { success: false, message: response.message ?? "Could not load site settings." };
  }
  return { success: true, data: sanitizeSiteSettings(response.data), message: "" };
}

/**
 * Saves a partial update. The server checks the admin role and validates every
 * field; on success the cached public settings are refreshed so the site, the
 * WhatsApp button and the SEO tags change on the next request.
 */
export async function saveSiteSettings(changes: Partial<SiteSettings>): Promise<Result> {
  const headers = await authHeader();
  if (!headers) return { success: false, message: "Your session has expired. Please sign in again." };
  const response = await apiClient.patch<SiteSettings>("/settings/admin", changes, headers);
  if (!response.success || !response.data) {
    return { success: false, message: response.message ?? "Could not save site settings." };
  }
  updateTag(SITE_SETTINGS_CACHE_TAG);
  return { success: true, data: sanitizeSiteSettings(response.data), message: "Settings saved." };
}
