import PublicShell from "@/components/shared/layout/PublicShell";

/**
 * Catalogue, detail, cart and checkout pages: the same shared header and left
 * menu as the homepage, without the right promo rail so pages keep their width.
 */
export default function CatalogLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
