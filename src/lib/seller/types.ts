/** Shapes returned by the /seller API (educational tools sellers). */
export type ShopStatus = "PENDING" | "APPROVED" | "REJECTED";

export type Shop = {
  id: string;
  slug: string;
  contactName: string;
  shopName: string | null;
  displayName: string;
  logoUrl: string | null;
  phoneLastFour: string;
  address: string;
  district: string;
  status: ShopStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  suspended: boolean;
  suspendReason: string | null;
  canSell: boolean;
  createdAt: string;
};

export type ProductStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

export type ProductChange = Partial<{
  title: string;
  description: string;
  category: string;
  imageUrls: string[];
  proposedPrice: string;
  mrp: string | null;
  weight: number;
  bookAuthor: string | null;
  bookPublisher: string | null;
  isbn: string | null;
}>;

export type SellerProduct = {
  id: string;
  title: string;
  description: string;
  category: string;
  imageUrls: string[];
  proposedPrice: number;
  approvedPrice: number | null;
  mrp: number | null;
  weight: number;
  stock: number;
  bookAuthor: string | null;
  bookPublisher: string | null;
  isbn: string | null;
  status: ProductStatus;
  reviewNote: string | null;
  commissionRate: number | null;
  pendingChanges: ProductChange | null;
  pendingChangesAt: string | null;
  changesReviewNote: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductCategory = { id: string; name: string; slug: string };

export type SellerOverview = {
  shop: Shop;
  products: {
    draft: number;
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
    changesWaiting: number;
    lowStock: number;
  };
  thisMonth: { unitsSold: number; salesAmount: number };
  earnings: { pending: number; available: number };
};

export type SaleLine = {
  id: string;
  orderId: string;
  orderNumber: string;
  orderedAt: string;
  orderStatus: string;
  cashOnDelivery: boolean;
  courierName: string | null;
  trackingNumber: string | null;
  product: { id: string; title: string; image: string | null };
  quantity: number;
  lineTotal: number;
  couponDiscount: number;
  inCombo: boolean;
  earning: number | null;
  commission: number | null;
  earningStatus: "NOT_YET" | "PENDING" | "AVAILABLE" | "REFUNDED";
  availableAt: string | null;
};

export const taka = (value: number | string | null | undefined) =>
  value === null || value === undefined
    ? "—"
    : `৳${Number(value).toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
