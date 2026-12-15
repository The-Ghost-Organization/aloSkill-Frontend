export type Product = {
  id: string;
  title: string;
  description: string;
  category: string;
  imageUrls: string[];
  proposedPrice: string | number;
  approvedPrice: string | number | null;
  weight: number;
  stock: number;
  status: "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  reviewNote: string | null;
  relatedCourseId?: string | null;
  relatedBookId?: string | null;
  commissionRate?: string | null;
  owner?: { email: string; instructorProfile: { displayName: string } | null };
  /** The registered creator who made it, when Aloskill listed it for them. */
  makerProfile?: { id: string; displayName: string; slug: string | null } | null;
  /** Aloskill (an admin) owns and sells it; the instructor only sees it. */
  listedByAloskill?: boolean;
  /** Set when an educational tools seller owns it (admin list). */
  seller?: { id: string; name: string } | null;
  /** A seller's edit to a live product, waiting for review. */
  pendingChanges?: Record<string, unknown> | null;
  mrp?: string | number | null;
  /** Public listing: the seller shop that sells it (null for creators and Aloskill). */
  soldBy?: { id: string; name: string; slug: string; logoUrl: string | null } | null;
  bookAuthor?: string | null;
  bookPublisher?: string | null;
  isbn?: string | null;
  receipts?: {
    id: string;
    receivedQuantity: number;
    damagedQuantity: number;
    note: string | null;
    createdAt: string;
  }[];
};
export type ProductPage = { items: Product[]; total: number; page: number; pageSize: number };
export const productMoney = (value: string | number | null) =>
  value === null
    ? "Awaiting approval"
    : `৳${Number(value).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export type ProductMaker = { id: string; displayName: string; isMaker: boolean };

/** Printed price shown crossed out when it is higher than the selling price. */
export const productMrp = (product: Pick<Product, "mrp" | "approvedPrice">): string | null =>
  product.mrp != null &&
  product.approvedPrice != null &&
  Number(product.mrp) > Number(product.approvedPrice)
    ? productMoney(product.mrp)
    : null;
