/** Bundle as returned by the /bundle API (prices in BDT). */
export type BundleItemView = {
  type: "course" | "ebook" | "product";
  id: string;
  title: string;
  image: string | null;
  /** Line price (unit price × quantity for products). */
  price: number | null;
  /** How many of this item the combo holds (always 1 for courses and e-books). */
  quantity?: number;
  available: boolean;
};

export type BundleView = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  /** What the buyer pays today (never more than the items' normal total). */
  price: number;
  /** Price the instructor set. */
  listPrice: number;
  regularTotal: number;
  savings: number;
  isActive: boolean;
  disabledByAdmin: boolean;
  disabledReason: string | null;
  available: boolean;
  instructorId: string | null;
  /** Set for a seller's product combo. */
  sellerId?: string | null;
  /** Instructor or shop name. */
  instructorName: string | null;
  /** "products" = a seller's combo of physical products. */
  kind?: "learning" | "products";
  items: BundleItemView[];
  createdAt: string;
  sales?: number;
};

export const formatTaka = (value: number) =>
  `৳${value.toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const savingsPercent = (b: Pick<BundleView, "regularTotal" | "savings">) =>
  b.regularTotal > 0 ? Math.round((b.savings / b.regularTotal) * 100) : 0;
