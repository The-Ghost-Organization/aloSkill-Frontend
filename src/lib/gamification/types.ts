export type InstructorTier = "NONE" | "GOLD" | "PLATINUM" | "PREMIUM";

export type TierThresholds = {
  minRating: number;
  minStudents: number;
  minRevenue: number;
  minCompletion: number;
};

export type GamificationSettings = {
  isEnabled: boolean;
  lessonPoints: number;
  coursePoints: number;
  quizPoints: number;
  reviewPoints: number;
  redeemEnabled: boolean;
  pointsPerTaka: number;
  minRedeemPoints: number;
  redeemValidDays: number;
  gold: TierThresholds;
  platinum: TierThresholds;
  updatedAt: string;
};

export type Achievement = {
  code: string;
  title: string;
  description: string;
  earnedAt?: string | null;
  earnedBy?: number;
};

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  name: string;
  avatarUrl: string | null;
  points: number;
};

export type LeaderboardPeriod = "week" | "month" | "all";

export type MyGamification = {
  enabled: boolean;
  pointsPerAction: { lesson: number; course: number; quiz: number; review: number };
  totalPoints: number;
  balance: number;
  redeem: { enabled: boolean; pointsPerTaka: number; minPoints: number; validDays: number };
  rewards: RewardCoupon[];
  allTimeRank: number | null;
  weekPoints: number;
  weekRank: number | null;
  streak: { current: number; best: number };
  achievements: Achievement[];
  recent: { id: string; points: number; reason: string; note: string | null; createdAt: string }[];
};

export type RewardCoupon = {
  id: string;
  code: string;
  amount: number;
  points: number;
  createdAt: string;
  endsAt: string | null;
  status: "active" | "used" | "expired" | "cancelled";
};

export type GamificationOverview = {
  enabled: boolean;
  totalPoints: number;
  redemptions: { pointsSpent: number; couponsIssued: number; couponsUsed: number; discountGiven: number };
  pointsLast30Days: number;
  activeEarnersLast30Days: number;
  achievements: Achievement[];
  tiers: Record<InstructorTier, number>;
  topLearners: LeaderboardEntry[];
};

export type InstructorMetrics = {
  rating: number | null;
  reviewCount: number;
  students: number;
  revenue: number;
  completionRate: number | null;
};

export type InstructorTierRow = {
  instructorId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  tier: InstructorTier;
  computedTier: InstructorTier;
  manualTier: InstructorTier | null;
  metrics: InstructorMetrics | null;
  computedAt: string | null;
};

export const TIER_LABEL: Record<InstructorTier, string> = {
  NONE: "No badge",
  GOLD: "Gold",
  PLATINUM: "Platinum",
  PREMIUM: "Premium",
};

export const REASON_LABEL: Record<string, string> = {
  LESSON_COMPLETED: "Lesson completed",
  COURSE_COMPLETED: "Course completed",
  QUIZ_PASSED: "Quiz passed",
  REVIEW_POSTED: "Review posted",
  ADJUSTMENT: "Adjusted by Aloskill",
  REDEEMED: "Spent on a coupon",
  REDEEM_REFUNDED: "Coupon returned",
};

export type AdminAccess = {
  fullAccess: boolean;
  permissions: string[];
  catalog: { key: string; label: string }[];
};
