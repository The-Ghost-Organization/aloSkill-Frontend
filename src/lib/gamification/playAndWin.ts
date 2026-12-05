/**
 * Types and browser helpers for the homepage reward games: the quiz, three
 * story games (startup, Eid shop, mela stall) and the lucky wheel. Scoring
 * and the prize draw happen on the server; the browser only keeps a
 * visitor's moves until they sign in to claim the prize.
 */

export const GAME_KINDS = ["quiz", "founder", "dokan", "mela", "wheel"] as const;
export type GameKind = (typeof GAME_KINDS)[number];
export type StoryKind = "founder" | "dokan" | "mela";

/** Admin names for each game. */
export const GAME_NAMES: Record<GameKind, string> = {
  quiz: "Quiz (Play & win)",
  founder: "Founder Mode (startup)",
  dokan: "Amar Dokan (Eid sale)",
  mela: "Boishakhi mela stall",
  wheel: "Lucky wheel",
};

export type PlayQuestion = { id: string; prompt: string; options: string[] };
export type PlayPrize = { id: string; label: string; description: string; minCorrect: number };
export type CouponScope = "ALL" | "COURSES" | "BOOKS" | "PRODUCTS";

export type Meters = { money: number; people: number; mood: number };
export type MeterLabel = { label: string; prefix?: string; suffix?: string };
export type StoryChoice = { id: string; label: string; effects: Meters };
export type StoryScenario = { id: string; title: string; story: string; choices: StoryChoice[] };
export type PublicStory = {
  meters: Record<keyof Meters, MeterLabel>;
  start: Meters;
  peopleValue: number;
  starThresholds: [number, number, number];
  scenarios: StoryScenario[];
};

export type LiveGame = {
  enabled: true;
  game: GameKind;
  round: number;
  title: string;
  subtitle: string;
  validHours: number;
  firstPurchaseOnly: boolean;
  endsAt: string | null;
  questions?: PlayQuestion[];
  story?: PublicStory;
  prizes: PlayPrize[];
};
export type PublicGame = { enabled: false } | LiveGame;

export type StorySummary = {
  meters: Meters;
  score: number;
  type: string;
  title: string;
  blurb: string;
};

export type PlayResult = {
  alreadyPlayed?: boolean;
  correct: number;
  total: number;
  prizeId: string;
  prize: string;
  playedAt: string;
  summary: StorySummary | null;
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

/** What a finished game sends to the server. */
export type PlayPayload =
  | { answers: Record<string, number> }
  | { choices: Record<string, string> }
  | Record<string, never>;

export const gameApi = {
  active: "/gamification/games/active",
  me: (g: GameKind) => `/gamification/games/${g}/me`,
  play: (g: GameKind) => `/gamification/games/${g}/play`,
  admin: "/gamification/admin/games",
  adminGame: (g: GameKind) => `/gamification/admin/games/${g}`,
  adminRound: (g: GameKind) => `/gamification/admin/games/${g}/new-round`,
};

/** Admin view of one game. `answer` is the index of the correct option. */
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
  game: GameKind;
  maxScore: number;
  isEnabled: boolean;
  startsAt: string | null;
  endsAt: string | null;
  priority: number;
  live: boolean;
  title: string;
  subtitle: string;
  round: number;
  validHours: number;
  firstPurchaseOnly: boolean;
  questions: AdminQuestion[];
  prizes: AdminPrize[];
  setupProblem: string | null;
  story?: {
    types: Record<string, { title: string; blurb: string }>;
    stars: [number, number, number];
  };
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

export type AdminGameRow = {
  game: GameKind;
  title: string;
  isEnabled: boolean;
  startsAt: string | null;
  endsAt: string | null;
  priority: number;
  round: number;
  live: boolean;
  setupProblem: string | null;
  plays: number;
  couponsUsed: number;
};
export type AdminGameList = { games: AdminGameRow[]; onHomepage: GameKind | null };

/** Chance of each prize, in percent, for a given score. Mirrors the server. */
export function prizeChances(prizes: AdminPrize[], correct: number): Map<string, number> {
  const pool = prizes.filter(p => p.weight > 0 && p.minCorrect <= correct);
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  return new Map(prizes.map(p => [p.id, total && pool.includes(p) ? (p.weight / total) * 100 : 0]));
}

/** Story score and stars, the same formula the server uses, for the live end screen. */
export function storyResult(story: PublicStory, m: Meters) {
  const factor = m.mood < 40 ? 0.6 : m.mood >= 80 ? 1.25 : 1;
  const score = m.money < 0 ? 0 : Math.round((m.money + m.people * story.peopleValue) * factor);
  return { score, stars: story.starThresholds.filter(t => score >= t).length };
}

export const stepMeters = (m: Meters, e: Meters): Meters => ({
  money: m.money + e.money,
  people: Math.max(0, m.people + e.people),
  mood: Math.min(100, Math.max(0, m.mood + e.mood)),
});

export const formatMeter = (value: number, label: MeterLabel) =>
  `${value < 0 ? "−" : ""}${label.prefix ?? ""}${Math.abs(value).toLocaleString("en-IN")}${label.suffix ?? ""}`;

export const PLAY_SECTION_ID = "play-and-win";

/** Where a prize can be spent, for the "use it now" button. */
export const SCOPE_HREF: Record<CouponScope, string> = {
  ALL: "/courses",
  COURSES: "/courses",
  BOOKS: "/books",
  PRODUCTS: "/products",
};

type Pending = { game: GameKind; round: number; payload: PlayPayload };
const KEY = "aloskill.homeGame.pending";

/**
 * A visitor's moves wait in localStorage (not sessionStorage) so they survive
 * signing up and opening the email verification link in a new tab. Storage
 * can be blocked, so every access is guarded; the visitor then plays again.
 */
export const pendingPlay = {
  get(game: GameKind, round: number): PlayPayload | null {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Pending;
      return parsed.game === game && parsed.round === round && typeof parsed.payload === "object"
        ? parsed.payload
        : null;
    } catch {
      return null;
    }
  },
  set(game: GameKind, round: number, payload: PlayPayload): void {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ game, round, payload } satisfies Pending));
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

/** "2 দিন 4 ঘণ্টা", "3 ঘণ্টা 12 মিনিট", "8 মিনিট 05 সেকেন্ড", or null once passed. */
export function timeLeft(endsAt: string | null, now: number): string | null {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d} দিন ${h} ঘণ্টা`;
  if (h > 0) return `${h} ঘণ্টা ${m} মিনিট`;
  return `${m} মিনিট ${String(s % 60).padStart(2, "0")} সেকেন্ড`;
}
