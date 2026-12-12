import { API_BASE_URL } from "@/config/apiUrl";

export type CreatorSpecialty = "INSTRUCTOR" | "AUTHOR" | "MAKER";
export type CreatorTab = "overview" | "courses" | "books" | "products" | "reviews";

export interface CreatorCourse {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  originalPrice: number | null;
  discountPrice: number | null;
  isDiscountActive: boolean;
  ratingAverage: number | null;
  ratingCount: number;
  enrollmentCount: number;
  level: string;
  category: string | null;
  /** Added with the 2026-12 page redesign; older APIs leave these out. */
  language?: string;
  moduleCount?: number;
  summary?: string | null;
}

export interface CreatorBook {
  id: string;
  title: string;
  author: string;
  coverImage: string;
  physicalRegularPrice: number | null;
  physicalSalePrice: number | null;
  digitalRegularPrice: number | null;
  digitalSalePrice: number | null;
  formats: string[];
  stock: number;
  rating: number | null;
  publisher: string;
  category: string | null;
  role: "AUTHOR" | "PUBLISHER";
  pages?: number | null;
  summary?: string | null;
}

export interface CreatorProduct {
  id: string;
  title: string;
  category: string;
  imageUrl: string | null;
  price: number | null;
  inStock: boolean;
}

export interface CreatorReview {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  createdAt: string;
  reviewer: string;
  reviewerAvatarUrl: string | null;
  item: { type: "COURSE" | "BOOK"; id: string; title: string; slug: string | null } | null;
}

export interface CreatorProfile {
  id: string;
  userId: string;
  slug: string;
  displayName: string;
  headline: string | null;
  coverImageUrl: string | null;
  avatarUrl: string | null;
  bio: string;
  expertise: string | null;
  qualifications: string;
  experience: number;
  currentOrg: string | null;
  website: string | null;
  memberSince: string;
  updatedAt: string;
  skills: string[];
  socialAccounts: { platform: string; url: string }[];
  specialties: CreatorSpecialty[];
  tier: string | null;
  authorSlug: string | null;
  stats: {
    courses: number;
    books: number;
    products: number;
    reviews: number;
    rating: number | null;
    students: number;
  };
  highlights: { courses: CreatorCourse[]; books: CreatorBook[]; products: CreatorProduct[] };
}

export interface CreatorPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** Public creator data is the same for everyone, so pages cache it for 5 minutes. */
const REVALIDATE_SECONDS = 300;

async function getJson<T>(path: string, fresh = false): Promise<T | null> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: REVALIDATE_SECONDS } }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { success?: boolean; data?: T };
    return payload.success ? (payload.data ?? null) : null;
  } catch (error) {
    console.error(`Creator API request failed: ${path}`, error);
    return null;
  }
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const fetchCreatorProfile = (slug: string, fresh = false) =>
  SLUG_PATTERN.test(slug)
    ? getJson<CreatorProfile>(`/creator/public/${slug}`, fresh)
    : Promise.resolve(null);

export type CreatorPageState = "LIVE" | "UNDER_REVIEW" | "UNAVAILABLE" | "NOT_FOUND";

/**
 * Why a handle has no page. Never cached, so a page approved a minute ago shows at once.
 * `null` means the API could not be reached, which is an outage, not a missing page.
 */
export const fetchCreatorState = async (slug: string): Promise<CreatorPageState | null> => {
  if (!SLUG_PATTERN.test(slug)) return "NOT_FOUND";
  const result = await getJson<{ state: CreatorPageState }>(`/creator/state/${slug}`, true);
  return result?.state ?? null;
};

export const fetchCreatorTab = <T>(
  slug: string,
  tab: Exclude<CreatorTab, "overview">,
  page: number,
  extra = ""
) => getJson<CreatorPage<T>>(`/creator/public/${slug}/${tab}?page=${page}${extra}`);

/** Finds the creator page for an old /instructors/<id>, /authors/<slug> or renamed /creators/<slug> link. */
export const resolveCreatorSlug = async (query: {
  userId?: string;
  authorSlug?: string;
  oldSlug?: string;
}) => {
  const params = new URLSearchParams(
    Object.entries(query).filter(([, value]) => Boolean(value)) as [string, string][]
  );
  const result = await getJson<{ slug: string | null }>(`/creator/resolve?${params.toString()}`);
  return result?.slug ?? null;
};

export const fetchCreatorSitemap = () =>
  getJson<{ slug: string; updatedAt: string }[]>("/creator/sitemap");

export const SITE_URL = (process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://aloskill.com").replace(
  /\/+$/,
  ""
);
