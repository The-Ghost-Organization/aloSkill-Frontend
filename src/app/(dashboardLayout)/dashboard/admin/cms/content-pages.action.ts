"use server";

import { updateTag } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { apiClient } from "@/lib/api/client";
import { contentPageTag } from "@/lib/content/getContentPage";

export type AdminContentPage = {
  id: string;
  slug: string;
  title: string;
  body: string;
  metaDescription: string | null;
  isPublished: boolean;
  updatedAt: string;
};
type Result<T> = { success: true; data: T } | { success: false; message: string };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const authHeader = async (): Promise<Record<string, string> | null> => {
  const session = await getServerSession(authOptions);
  return session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : null;
};

export async function listContentPages(): Promise<Result<AdminContentPage[]>> {
  const headers = await authHeader();
  if (!headers) return { success: false, message: "Your session has expired. Please sign in again." };
  const r = await apiClient.get<AdminContentPage[]>("/platform/admin/pages", headers);
  return r.success && r.data ? { success: true, data: r.data } : { success: false, message: r.message ?? "Could not load pages." };
}

/** Saves a page; the public page refreshes on the next request. */
export async function saveContentPage(
  slug: string,
  page: { title: string; body: string; metaDescription: string | null; isPublished: boolean },
): Promise<Result<AdminContentPage>> {
  if (!SLUG.test(slug) || slug.length > 80) return { success: false, message: "Use lowercase letters, numbers and dashes for the address." };
  const headers = await authHeader();
  if (!headers) return { success: false, message: "Your session has expired. Please sign in again." };
  const r = await apiClient.put<AdminContentPage>(`/platform/admin/pages/${slug}`, page, headers);
  if (!r.success || !r.data) return { success: false, message: r.message ?? "Could not save the page." };
  updateTag(contentPageTag(slug));
  return { success: true, data: r.data };
}

export async function deleteContentPage(slug: string): Promise<Result<{ slug: string }>> {
  if (!SLUG.test(slug)) return { success: false, message: "Page not found." };
  const headers = await authHeader();
  if (!headers) return { success: false, message: "Your session has expired. Please sign in again." };
  const r = await apiClient.delete<{ slug: string }>(`/platform/admin/pages/${slug}`, undefined, headers);
  if (!r.success) return { success: false, message: r.message ?? "Could not delete the page." };
  updateTag(contentPageTag(slug));
  return { success: true, data: { slug } };
}
