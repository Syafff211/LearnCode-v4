import { ApiError, handleRouteError, jsonOk, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getVercelToken, removeVercelProject } from "@/lib/webku";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE() {
  try {
    const { user } = await requireApiSession();
    const admin = createSupabaseAdminClient();
    const { data: sites, error: siteError } = await admin.from("webku_sites").select("id,status,cloudflare_record_ids,vercel_project_id,deployment_id").eq("user_id", user.id);
    if (siteError) throw new ApiError(503, "webku_unavailable", "Data website belum bisa dimuat.");
    if ((sites ?? []).some((site) => site.status !== "draft" || (site.cloudflare_record_ids ?? []).length > 0 || site.deployment_id)) {
      throw new ApiError(409, "sites_still_published", "Bersihkan atau hapus semua deployment aktif sebelum memutus akun Vercel.");
    }
    const connection = await getVercelToken(user.id);
    const projectSites = (sites ?? []).filter((site) => site.vercel_project_id);
    if (projectSites.length && !connection) throw new ApiError(409, "vercel_connection_missing", "Hubungkan lagi akun Vercel untuk membersihkan project WebKu lebih dulu.");
    for (const site of projectSites) {
      await removeVercelProject(connection!.token, connection!.teamId, site.vercel_project_id!);
      const { error: clearError } = await admin.from("webku_sites").update({ vercel_project_id: null }).eq("id", site.id).eq("user_id", user.id);
      if (clearError) throw new ApiError(503, "project_cleanup_failed", "Project telah dihapus, tetapi status WebKu belum diperbarui.");
    }
    const { error } = await admin.from("webku_vercel_connections").delete().eq("user_id", user.id);
    if (error) throw new ApiError(503, "disconnect_failed", "Koneksi Vercel belum bisa diputus.");
    return jsonOk({ disconnected: true });
  } catch (error) { return handleRouteError(error); }
}
