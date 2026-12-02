"use server";

import { updateTag } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { apiClient } from "@/lib/api/client";
import {
  APPEARANCE_CACHE_TAG,
  sanitizeAppearance,
  type SiteAppearance,
} from "@/lib/appearance/appearance";

type SaveResult =
  | { success: true; data: SiteAppearance; message: string }
  | { success: false; message: string };

/**
 * Saves the site appearance. The backend enforces admin access and validates
 * every field; this action only forwards the session token and, on success,
 * refreshes the cached theme so every page picks it up on the next request.
 */
export async function saveSiteAppearance(input: SiteAppearance): Promise<SaveResult> {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return { success: false, message: "Your session has expired. Please sign in again." };
  }

  const response = await apiClient.put<SiteAppearance>(
    "/appearance",
    sanitizeAppearance(input),
    { Authorization: `Bearer ${session.accessToken}` }
  );
  if (!response.success || !response.data) {
    return { success: false, message: response.message ?? "Could not save the appearance." };
  }

  updateTag(APPEARANCE_CACHE_TAG);
  return {
    success: true,
    data: sanitizeAppearance(response.data),
    message: "Appearance saved. The new design is live across the site.",
  };
}
