/**
 * Carries the coupon code from the cart to checkout for this browser tab.
 * Session storage can be unavailable (private mode, blocked storage), so
 * every access is guarded and the checkout still works without it.
 */
const KEY = "aloskill.checkout.couponCode";

export const couponStorage = {
  get(): string {
    try {
      return window.sessionStorage.getItem(KEY) ?? "";
    } catch {
      return "";
    }
  },
  set(code: string): void {
    try {
      window.sessionStorage.setItem(KEY, code);
    } catch {
      /* storage unavailable: the code is simply not remembered */
    }
  },
  clear(): void {
    try {
      window.sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};

export type CouponSummary = {
  code: string;
  description: string | null;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  maxDiscount: number | null;
  minOrderAmount: number | null;
  scope: "ALL" | "COURSES" | "BOOKS" | "PRODUCTS";
  endsAt: string | null;
  instructorOnly: boolean;
};

const SCOPE_TEXT: Record<CouponSummary["scope"], string> = {
  ALL: "your order",
  COURSES: "courses",
  BOOKS: "books",
  PRODUCTS: "products",
};

/** Short buyer-facing description, e.g. "15% off courses (up to ৳300)". */
export function describeCoupon(c: CouponSummary): string {
  const amount = c.discountType === "PERCENT" ? `${c.discountValue}% off` : `৳${c.discountValue} off`;
  const target = c.instructorOnly ? `this instructor's ${c.scope === "ALL" ? "items" : SCOPE_TEXT[c.scope]}` : SCOPE_TEXT[c.scope];
  const cap = c.maxDiscount ? ` (up to ৳${c.maxDiscount})` : "";
  const min = c.minOrderAmount ? `, minimum ৳${c.minOrderAmount}` : "";
  return `${amount} ${target}${cap}${min}`;
}
