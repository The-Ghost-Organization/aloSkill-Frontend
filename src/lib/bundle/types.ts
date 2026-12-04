/** Bundle as returned by the /bundle API (prices in BDT). */
export type BundleItemView = {
  type: "course" | "ebook";
  id: string;
  title: string;
  image: string | null;
  price: number | null;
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
  instructorId: string;
  instructorName: string | null;
  items: BundleItemView[];
  createdAt: string;
  sales?: number;
};

export const formatTaka = (value: number) =>
  `৳${value.toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const savingsPercent = (b: Pick<BundleView, "regularTotal" | "savings">) =>
  b.regularTotal > 0 ? Math.round((b.savings / b.regularTotal) * 100) : 0;
