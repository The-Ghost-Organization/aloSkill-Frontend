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
