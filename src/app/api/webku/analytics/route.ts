import { z } from "zod";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { WEBKU_DOMAIN } from "@/lib/webku";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const eventSchema = z.object({ siteId: z.uuid() }).strict();

function emptyResponse(status = 204, origin?: string) {
  return new Response(null, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...(origin ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {}),
    },
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("Origin") ?? "";
  if (!origin) return emptyResponse();
  try {
    const raw = await request.text();
    if (raw.length > 2048) return emptyResponse();
    const parsed = eventSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return emptyResponse();
    const admin = createSupabaseAdminClient();
    const { data: site } = await admin.from("webku_sites").select("id,user_id,subdomain,status,analytics_enabled").eq("id", parsed.data.siteId).maybeSingle();
    if (!site || site.status !== "published" || !site.analytics_enabled || origin !== `https://${site.subdomain}.${WEBKU_DOMAIN}`) return emptyResponse();
    const entitlement = await getSubscriptionEntitlement(String(site.user_id));
    if (!entitlement.limits.webkuVisitorStats) return emptyResponse();
    await admin.rpc("webku_record_page_view", { p_site_id: site.id });
    return emptyResponse(204, origin);
  } catch {
    return emptyResponse();
  }
}
