import "server-only";

import { ApiError } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getPlanKey, getPlanLimits, SUBSCRIPTION_PLANS, type SubscriptionPlanKey } from "@/lib/subscription/plans";

export type ActiveSubscription = {
  id: string;
  planKey: Exclude<SubscriptionPlanKey, "free">;
  startsAt: string;
  expiresAt: string;
  durationMonths: 1 | 3;
  badge: string;
};

export async function getSubscriptionEntitlement(userId: string) {
  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("subscriptions")
    .select("id, plan_key, duration_months, starts_at, expires_at")
    .eq("user_id", userId)
    .eq("status", "active")
    .lte("starts_at", now)
    .gt("expires_at", now)
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[subscription] entitlement lookup failed", error.message);
    throw new ApiError(503, "subscription_unavailable", "Status paket belum dapat diperiksa.");
  }

  const planKey = getPlanKey(data?.plan_key);
  const plan = SUBSCRIPTION_PLANS[planKey];
  return {
    planKey,
    planName: plan.name,
    badge: plan.badge,
    limits: getPlanLimits(planKey),
    subscription: data && planKey !== "free" ? {
      id: String(data.id),
      planKey,
      startsAt: String(data.starts_at),
      expiresAt: String(data.expires_at),
      durationMonths: Number(data.duration_months) === 3 ? 3 as const : 1 as const,
      badge: plan.badge!,
    } satisfies ActiveSubscription : null,
  };
}

export async function getPaymentHistory(userId: string, limit = 20) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("subscription_orders")
    .select("id, plan_key, duration_months, invoice_id, order_id, amount, total_amount, status, environment, expires_at, paid_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[subscription] payment history lookup failed", error.message);
    throw new ApiError(503, "payment_history_unavailable", "Riwayat pembayaran belum dapat dimuat.");
  }
  return data ?? [];
}
