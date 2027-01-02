import QRCode from "qrcode";

import { ApiError, handleRouteError, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { isPaidPlanKey } from "@/lib/subscription/plans";
import { WEBKU_DOMAIN } from "@/lib/webku";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeFilename(value: string) {
  const slug = value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return slug || "webku";
}

export async function GET(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const entitlement = await getSubscriptionEntitlement(user.id);
    if (!isPaidPlanKey(entitlement.planKey)) throw new ApiError(403, "feature_locked", "Unduh QR code tersedia mulai paket Essential.");
    const { siteId } = await params;
    const admin = createSupabaseAdminClient();
    const { data: site, error } = await admin.from("webku_sites").select("id,subdomain,status").eq("id", siteId).eq("user_id", user.id).maybeSingle();
    if (error) throw new ApiError(503, "webku_unavailable", "Status website belum dapat diperiksa.");
    if (!site) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    if (site.status !== "published") throw new ApiError(409, "site_not_online", "QR code hanya tersedia untuk website Online.");

    const url = `https://${site.subdomain}.${WEBKU_DOMAIN}`;
    const png = await QRCode.toBuffer(url, { type: "png", errorCorrectionLevel: "M", margin: 2, width: 512 });
    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename=\"${safeFilename(site.subdomain)}-qr.png\"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
