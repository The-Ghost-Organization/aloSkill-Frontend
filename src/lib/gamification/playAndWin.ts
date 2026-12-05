/**
 * Types and browser helpers for the homepage "Play & win" quiz.
 * Grading and the prize draw happen on the server; the browser only keeps a
 * visitor's answers until they sign in to claim the prize.
 */

export type PlayQuestion = { id: string; prompt: string; options: string[] };
export type PlayPrize = { id: string; label: string; description: string; minCorrect: number };
export type CouponScope = "ALL" | "COURSES" | "BOOKS" | "PRODUCTS";

export type PublicGame =
  | { enabled: false }
  | {
      enabled: true;
      round: number;
      title: string;
      subtitle: string;
      validHours: number;
      firstPurchaseOnly: boolean;
      questions: PlayQuestion[];
      prizes: PlayPrize[];
    };

export type PlayResult = {
  alreadyPlayed?: boolean;
  correct: number;
  total: number;
  prize: string;
  playedAt: string;
  coupon: {
    code: string;
    description: string;
    scope: CouponScope;
    endsAt: string | null;
    firstPurchaseOnly: boolean;
    status: "active" | "used" | "expired" | "cancelled";
  } | null;
};

export type MyPlay = {
  canPlay: boolean;
  reason: "played" | "not_first_purchase" | null;
  result: PlayResult | null;
};

/** Admin view. `answer` is the index of the correct option. */
export type AdminQuestion = PlayQuestion & { answer: number };
export type AdminPrize = {
  id: string;
  label: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  maxDiscount: number | null;
  minOrderAmount: number | null;
  scope: CouponScope;
  weight: number;
  minCorrect: number;
};

export type AdminGame = {
  isEnabled: boolean;
  title: string;
  subtitle: string;
  round: number;
  validHours: number;
  firstPurchaseOnly: boolean;
  questions: AdminQuestion[];
  prizes: AdminPrize[];
  setupProblem: string | null;
  updatedAt: string;
  stats: {
    plays: number;
    playsThisRound: number;
    couponsUsed: number;
    couponsUsedThisRound: number;
    discountGiven: number;
    byPrize: { prizeId: string; label: string; won: number; used: number }[];
  };
};

/** Chance of each prize, in percent, for a given number of correct answers. Mirrors the server. */
export function prizeChances(prizes: AdminPrize[], correct: number): Map<string, number> {
  const pool = prizes.filter(p => p.weight > 0 && p.minCorrect <= correct);
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  return new Map(prizes.map(p => [p.id, total && pool.includes(p) ? (p.weight / total) * 100 : 0]));
}

export const PLAY_SECTION_ID = "play-and-win";

/** Where a prize can be spent, for the "Use it now" button. */
export const SCOPE_HREF: Record<CouponScope, string> = {
  ALL: "/courses",
  COURSES: "/courses",
  BOOKS: "/books",
  PRODUCTS: "/products",
};

type Pending = { round: number; answers: Record<string, number> };
const KEY = "aloskill.playAndWin.pending";

/**
 * Answers wait in localStorage (not sessionStorage) so they survive signing
 * up and opening the email verification link in a new tab. Storage can be
 * blocked, so every access is guarded; the visitor then simply plays again.
 */
export const pendingAnswers = {
  get(round: number): Record<string, number> | null {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Pending;
      return parsed.round === round && parsed.answers && typeof parsed.answers === "object"
        ? parsed.answers
        : null;
    } catch {
      return null;
    }
  },
  set(round: number, answers: Record<string, number>): void {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ round, answers } satisfies Pending));
    } catch {
      /* storage unavailable */
    }
  },
  clear(): void {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};

/** "2d 4h", "3h 12m", "8m 05s" until the given time, or null once it has passed. */
export function timeLeft(endsAt: string | null, now: number): string | null {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${String(s % 60).padStart(2, "0")}s`;
}
