import { z } from "zod";
import { ApiError, handleRouteError, jsonOk, readJson } from "@/lib/api";
import { getAdminAuthState } from "@/lib/admin/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { deleteCloudflareRecord, getVercelToken, removeVercelDeployment, removeVercelDomain, WEBKU_DOMAIN } from "@/lib/webku";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const actionSchema = z.object({ reportId: z.uuid(), action: z.enum(["reviewed", "dismissed", "disable"]) }).strict();

async function requireAdmin() {
  const state = await getAdminAuthState();
  if (state.status !== "ok") throw new ApiError(state.status === "unauthenticated" ? 401 : state.status === "forbidden" ? 403 : 503, "admin_required", "Akses admin diperlukan.");
  return state.context;
}

export async function GET() {
  try {
    const { db } = await requireAdmin();
    const { data, error } = await db.from("webku_reports").select("id,site_id,reason,details,status,created_at,resolved_at,webku_sites(id,user_id,subdomain,title,status,cloudflare_record_ids,vercel_project_id)").order("created_at", { ascending: false }).limit(100);
    if (error) throw new ApiError(503, "reports_unavailable", "Laporan WebKu belum bisa dimuat. Pastikan migration sudah diterapkan.");
    return jsonOk({ reports: data ?? [] });
  } catch (error) { return handleRouteError(error); }
}

export async function PATCH(request: Request) {
  try {
    await requireAdmin();
    const { reportId, action } = actionSchema.parse(await readJson(request));
    const admin = createSupabaseAdminClient();
    const { data: report, error } = await admin.from("webku_reports").select("id,site_id,status").eq("id", reportId).maybeSingle();
    if (error || !report) throw new ApiError(404, "report_not_found", "Laporan tidak ditemukan.");
    if (action !== "disable") {
      const { error: updateError } = await admin.from("webku_reports").update({ status: action, resolved_at: new Date().toISOString() }).eq("id", reportId);
      if (updateError) throw new ApiError(503, "report_update_failed", "Laporan belum bisa diperbarui.");
      return jsonOk({ updated: true, status: action });
    }
    const { data: site, error: siteError } = await admin.from("webku_sites").select("id,user_id,subdomain,status,cloudflare_record_ids,vercel_project_id,deployment_id").eq("id", report.site_id).maybeSingle();
    if (siteError || !site) throw new ApiError(404, "site_not_found", "Website terkait tidak ditemukan.");
    for (const recordId of (site.cloudflare_record_ids ?? []) as string[]) await deleteCloudflareRecord(recordId);
    let detachWarning: string | null = null;
    if (site.vercel_project_id) {
      try {
        const connection = await getVercelToken(site.user_id);
        if (connection) {
          await removeVercelDomain(connection.token, connection.teamId, site.vercel_project_id, `${site.subdomain}.${WEBKU_DOMAIN}`);
          if (site.deployment_id) await removeVercelDeployment(connection.token, connection.teamId, site.deployment_id);
        } else detachWarning = "Akun Vercel siswa tidak tersedia untuk melepaskan domain proyek.";
      } catch { detachWarning = "DNS dinonaktifkan, tetapi domain proyek Vercel perlu dilepas manual."; }
    }
    const { error: siteUpdateError } = await admin.from("webku_sites").update({ status: "disabled", cloudflare_record_ids: [], ...(detachWarning ? {} : { deployment_id: null, deployment_url: null }), disabled_at: new Date().toISOString(), last_error: detachWarning }).eq("id", site.id);
    if (siteUpdateError) throw new ApiError(503, "disable_state_failed", "DNS telah dihapus tetapi status situs belum bisa diperbarui.");
    const { error: reportUpdateError } = await admin.from("webku_reports").update({ status: "disabled", resolved_at: new Date().toISOString() }).eq("id", reportId);
    if (reportUpdateError) throw new ApiError(503, "report_update_failed", "Situs telah dinonaktifkan, tetapi status laporan belum diperbarui.");
    return jsonOk({ disabled: true, warning: detachWarning });
  } catch (error) { return handleRouteError(error); }
}
