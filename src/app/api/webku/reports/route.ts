import { z } from "zod";
import { ApiError, handleRouteError, jsonOk, readJson } from "@/lib/api";
import { getSessionContext } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reportSchema = z.object({ siteId: z.uuid(), reason: z.string().trim().min(1).max(80), details: z.string().trim().max(1000).default("") }).strict();

export async function POST(request: Request) {
  try {
    const input = reportSchema.parse(await readJson(request));
    const session = await getSessionContext();
    const admin = createSupabaseAdminClient();
    const { data: site, error: siteError } = await admin.from("webku_sites").select("id,status,cloudflare_record_ids").eq("id", input.siteId).maybeSingle();
    if (siteError) throw new ApiError(503, "report_unavailable", "Pelaporan belum tersedia.");
    const mayBePublic = site?.status === "published" || (site?.status === "error" && Array.isArray(site.cloudflare_record_ids) && site.cloudflare_record_ids.length > 0);
    if (!site || !mayBePublic) throw new ApiError(404, "site_not_found", "Website tidak ditemukan atau sudah tidak aktif.");
    const { error } = await admin.from("webku_reports").insert({ site_id: site.id, reporter_user_id: session?.user.id ?? null, reason: input.reason, details: input.details });
    if (error) throw new ApiError(503, "report_unavailable", "Laporan belum bisa dikirim. Coba lagi nanti.");
    return jsonOk({ submitted: true }, { status: 201 });
  } catch (error) { return handleRouteError(error); }
}
