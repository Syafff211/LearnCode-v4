export const SUBSCRIPTION_PLANS = {
  free: {
    key: "free",
    name: "Gratis",
    monthlyPrice: 0,
    threeMonthPrice: 0,
    webSlots: 3,
    dailyAiQuota: 30,
    versionLimit: 3,
    badge: null,
    webkuVisitorStats: false,
  },
  essential: {
    key: "essential",
    name: "Essential",
    monthlyPrice: 5_000,
    threeMonthPrice: 15_000,
    webSlots: 7,
    dailyAiQuota: 60,
    versionLimit: 10,
    badge: "Essential",
    webkuVisitorStats: false,
  },
  advanced: {
    key: "advanced",
    name: "Advanced",
    monthlyPrice: 10_000,
    threeMonthPrice: 30_000,
    webSlots: 15,
    dailyAiQuota: 150,
    versionLimit: 30,
    badge: "Advanced",
    webkuVisitorStats: true,
  },
} as const;

export type SubscriptionPlanKey = keyof typeof SUBSCRIPTION_PLANS;
export type PaidPlanKey = Exclude<SubscriptionPlanKey, "free">;
export type SubscriptionDuration = 1 | 3;
export type SubscriptionLimits = {
  webSlots: number;
  dailyAiQuota: number;
  versionLimit: number;
  webkuVisitorStats: boolean;
};

export function isPaidPlanKey(value: unknown): value is PaidPlanKey {
  return value === "essential" || value === "advanced";
}

export function isSubscriptionDuration(value: unknown): value is SubscriptionDuration {
  return value === 1 || value === 3;
}

export function getPlanPrice(plan: PaidPlanKey, duration: SubscriptionDuration): number {
  return duration === 3
    ? SUBSCRIPTION_PLANS[plan].threeMonthPrice
    : SUBSCRIPTION_PLANS[plan].monthlyPrice;
}

export function getPlanLimits(plan: SubscriptionPlanKey): SubscriptionLimits {
  const item = SUBSCRIPTION_PLANS[plan];
  return {
    webSlots: item.webSlots,
    dailyAiQuota: item.dailyAiQuota,
    versionLimit: item.versionLimit,
    webkuVisitorStats: item.webkuVisitorStats,
  };
}

export function getPlanKey(value: unknown): SubscriptionPlanKey {
  return value === "essential" || value === "advanced" ? value : "free";
}
