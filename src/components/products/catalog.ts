/**
 * Single source of truth for the "Books & Resources" catalog routes.
 * Used by the catalog page tabs, the left sidebar, product detail breadcrumbs,
 * and the legacy /products redirect so every entry point stays in sync.
 */

export const CATALOG_PATH = "/books";
export const CATALOG_TAB_PARAM = "tab";

export const CATALOG_TABS = ["books", "products"] as const;
export type CatalogTab = (typeof CATALOG_TABS)[number];

export const DEFAULT_CATALOG_TAB: CatalogTab = "books";

/** Narrow any incoming query value to a valid tab (unknown values fall back to books). */
export function parseCatalogTab(value: string | string[] | null | undefined): CatalogTab {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "products" ? "products" : DEFAULT_CATALOG_TAB;
}

/** Canonical URL for a tab. The default tab has no query string (`/books`). */
export function catalogHref(tab: CatalogTab): string {
  return tab === DEFAULT_CATALOG_TAB ? CATALOG_PATH : `${CATALOG_PATH}?${CATALOG_TAB_PARAM}=${tab}`;
}

export const PRODUCTS_CATALOG_HREF = catalogHref("products");
export const BOOKS_CATALOG_HREF = catalogHref("books");

/** URL params the products tab reads on load (set by the sidebar search and category links). */
export const PRODUCT_SEARCH_PARAM = "q";
export const PRODUCT_CATEGORY_PARAM = "category";

/**
 * Suggested product categories, shown in the sidebar and offered (not enforced)
 * when a maker creates a product. Products keep a free-text category.
 */
export const PRODUCT_CATEGORIES = ["Books & Resources", "Tools", "Business & Educational"] as const;

/** Products tab, optionally pre-filtered by a search term and/or a category. */
export function productsHref({ search, category }: { search?: string; category?: string } = {}): string {
  const params = new URLSearchParams({ [CATALOG_TAB_PARAM]: "products" });
  const q = search?.trim();
  if (q) params.set(PRODUCT_SEARCH_PARAM, q.slice(0, 120));
  if (category) params.set(PRODUCT_CATEGORY_PARAM, category);
  return `${CATALOG_PATH}?${params.toString()}`;
}
