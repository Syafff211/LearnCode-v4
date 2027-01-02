import { ApiError, handleRouteError, jsonOk, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const entitlement = await getSubscriptionEntitlement(user.id);
    if (!entitlement.limits.webkuVisitorStats) throw new ApiError(403, "stats_plan_required", "Statistik kunjungan tersedia pada paket Advanced.");
    const admin = createSupabaseAdminClient();
    const { data: site, error: siteError } = await admin.from("webku_sites").select("id,status,analytics_enabled").eq("id", siteId).eq("user_id", user.id).maybeSingle();
    if (siteError) throw new ApiError(503, "stats_unavailable", "Statistik belum dapat dimuat.");
    if (!site) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    const fromDate = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
    const { data, error } = await admin.from("webku_daily_stats").select("visit_date,page_views").eq("site_id", site.id).gte("visit_date", fromDate).order("visit_date", { ascending: true });
    if (error) throw new ApiError(503, "stats_unavailable", "Statistik belum dapat dimuat.");
    const daily = (data ?? []).map((row) => ({ date: String(row.visit_date), views: Number(row.page_views) }));
    return jsonOk({ totalViews30Days: daily.reduce((sum, item) => sum + item.views, 0), daily, tracking: site.status === "published" && site.analytics_enabled });
  } catch (error) {
    return handleRouteError(error);
  }
}
