import { z } from "zod";

import { ApiError, handleRouteError, jsonOk, readJson, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { isPaidPlanKey } from "@/lib/subscription/plans";

export const dynamic = "force-dynamic";
const schema = z.object({ enabled: z.boolean() }).strict();

export async function PATCH(request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const entitlement = await getSubscriptionEntitlement(user.id);
    const input = schema.parse(await readJson(request));
    if (!isPaidPlanKey(entitlement.planKey) && !input.enabled) {
      throw new ApiError(403, "feature_locked", "Watermark hanya dapat dimatikan mulai paket Essential.");
    }
    const { siteId } = await params;
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("webku_sites")
      .update({ watermark_enabled: entitlement.planKey === "free" ? true : input.enabled })
      .eq("id", siteId).eq("user_id", user.id)
      .select("id,watermark_enabled").maybeSingle();
    if (error) throw new ApiError(503, "watermark_save_failed", "Preferensi watermark belum dapat disimpan.");
    if (!data) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    return jsonOk({ watermarkEnabled: Boolean(data.watermark_enabled), plan: entitlement.planKey });
  } catch (error) {
    return handleRouteError(error);
  }
}
