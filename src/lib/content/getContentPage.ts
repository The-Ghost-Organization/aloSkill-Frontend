import { config } from "@/config/env";

export type ContentPage = {
  slug: string;
  title: string;
  body: string;
  metaDescription: string | null;
  updatedAt: string;
};

const API_BASE_URL = config.NEXT_PUBLIC_BACKEND_API_URL.replace(/\/+$/, "");
export const contentPageTag = (slug: string) => `content-page:${slug}`;

/** A published CMS page, or null when it is missing, unpublished or the API is down. */
export async function getContentPage(slug: string): Promise<ContentPage | null> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  try {
    const response = await fetch(`${API_BASE_URL}/platform/pages/${slug}`, {
      next: { revalidate: 60, tags: [contentPageTag(slug)] },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { data?: ContentPage };
    return payload.data ?? null;
  } catch {
    return null;
  }
}
