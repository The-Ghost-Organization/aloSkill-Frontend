// app/sitemap.ts
import { fetchCreatorSitemap, SITE_URL } from "@/lib/api/creator";
import { type MetadataRoute } from "next";

// Rebuilt at most once an hour so new creators show up without a deploy.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const creators = (await fetchCreatorSitemap()) ?? [];
  return [
    {
      url: "https://aloskill.com",
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: "https://aloskill.com/courses",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: "https://aloskill.com/instructors",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: "https://aloskill.com/creators",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...creators.map(creator => ({
      url: `${SITE_URL}/creators/${creator.slug}`,
      lastModified: new Date(creator.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    {
      url: "https://aloskill.com/about",
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];
}
