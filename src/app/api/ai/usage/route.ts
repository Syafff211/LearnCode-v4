import { getAiSettings } from "@/lib/ai/settings";
import { handleRouteError, jsonError, jsonOk, requireApiSession } from "@/lib/api";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, supabase } = await requireApiSession();
    const [settings, entitlement] = await Promise.all([getAiSettings(), getSubscriptionEntitlement(user.id)]);
    const dailyLimit = entitlement.limits.dailyAiQuota;
    const today = new Date().toISOString().slice(0, 10);

    const { data, error } = await supabase
      .from("ai_usage")
      .select("message_count, usage_date")
      .eq("user_id", user.id)
      .eq("usage_date", today)
      .maybeSingle();

    if (error) {
      console.error("[ai] usage lookup failed", error.message);
      return jsonError(500, "usage_failed", "Kuota AI belum bisa dibaca. Coba lagi.");
    }

    const used = Number(data?.message_count ?? 0);
    return jsonOk({
      enabled: settings.enabled,
      limit: dailyLimit,
      used,
      remaining: Math.max(0, dailyLimit - used),
      date: today,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
