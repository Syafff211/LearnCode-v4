import { z } from "zod";
import { ApiError, handleRouteError, jsonOk, readJson, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getVercelToken, removeVercelProject, unpublishWebkuSite, type WebkuSite } from "@/lib/webku";
import { fromWebkuEditorFiles, parseWebkuProject } from "@/lib/webku-project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const updateSchema = z.object({ title: z.string().trim().min(1).max(80).optional(), files: z.unknown().optional() }).strict();

export async function PATCH(request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const input = updateSchema.parse(await readJson(request));
    if (input.title === undefined && input.files === undefined) throw new ApiError(400, "empty_update", "Tidak ada perubahan untuk disimpan.");
    const update: Record<string, unknown> = {};
    if (input.title !== undefined) update.title = input.title;
    if (input.files !== undefined) {
      const files = parseWebkuProject(input.files) ?? fromWebkuEditorFiles(input.files);
      if (!files) throw new ApiError(422, "invalid_files", "Project harus berisi index.html, package.json, atau vercel.json yang valid; maksimal 100 file, 1 MB per file, 2,5 MB total. Path berbahaya dan file rahasia .env tidak diizinkan.");
      update.files = files;
    }
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("webku_sites").update(update).eq("id", siteId).eq("user_id", user.id).select("id,user_id,subdomain,title,files,status,vercel_project_id,deployment_id,deployment_url,last_error,published_at,disabled_at,created_at,updated_at").maybeSingle();
    if (error) throw new ApiError(503, "save_failed", "Perubahan belum bisa disimpan.");
    if (!data) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    return jsonOk({ site: data });
  } catch (error) { return handleRouteError(error); }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const admin = createSupabaseAdminClient();
    const { data: site, error } = await admin.from("webku_sites").select("*").eq("id", siteId).eq("user_id", user.id).maybeSingle();
    if (error) throw new ApiError(503, "webku_unavailable", "Data website belum bisa dimuat.");
    if (!site) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    if (site.status === "deploying" && Date.now() - Date.parse(site.updated_at) > 2 * 60_000) {
      await admin.from("webku_sites").update({ status: "error", last_error: "Publikasi sebelumnya berhenti sebelum selesai." }).eq("id", site.id).eq("user_id", user.id).eq("status", "deploying");
      site.status = "error";
    }
    if (site.status === "deploying") throw new ApiError(409, "publish_in_progress", "Tunggu publikasi selesai sebelum menghapus website.");
    if (site.cloudflare_record_ids?.length || site.vercel_project_id || site.deployment_id || site.status === "published" || site.status === "disabled") {
      try {
        await unpublishWebkuSite(site as WebkuSite, user.id);
        if (site.vercel_project_id) {
          const connection = await getVercelToken(user.id);
          if (!connection) throw new Error("Reconnect Vercel before deleting this project.");
          await removeVercelProject(connection.token, connection.teamId, site.vercel_project_id);
        }
      } catch { throw new ApiError(502, "unpublish_failed", "Domain, deployment, atau project belum berhasil dibersihkan. Hubungkan lagi akun Vercel bila diminta, lalu coba hapus kembali."); }
    }
    const { error: deleteError } = await admin.from("webku_sites").delete().eq("id", siteId).eq("user_id", user.id);
    if (deleteError) throw new ApiError(503, "delete_failed", "Website belum bisa dihapus.");
    return jsonOk({ deleted: true });
  } catch (error) { return handleRouteError(error); }
}
