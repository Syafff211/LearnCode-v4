import { z } from "zod";

import { ApiError, handleRouteError, jsonOk, readJson, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { fromWebkuEditorFiles, parseWebkuProject } from "@/lib/webku-project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const snapshotSchema = z.object({ label: z.string().trim().min(1).max(120), title: z.string().trim().min(1).max(80), files: z.unknown() }).strict();

async function loadVersions(siteId: string, userId: string, limit: number) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("webku_versions")
    .select("id,site_id,label,title,files,created_at")
    .eq("site_id", siteId).eq("user_id", userId)
    .order("created_at", { ascending: false }).limit(limit);
  if (error) throw new ApiError(503, "versions_unavailable", "Riwayat versi belum dapat dimuat.");
  return data ?? [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const entitlement = await getSubscriptionEntitlement(user.id);
    const admin = createSupabaseAdminClient();
    const { data: site, error } = await admin.from("webku_sites").select("id").eq("id", siteId).eq("user_id", user.id).maybeSingle();
    if (error) throw new ApiError(503, "webku_unavailable", "Data website belum dapat dimuat.");
    if (!site) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    const versions = await loadVersions(siteId, user.id, entitlement.limits.versionLimit);
    return jsonOk({ versions, limit: entitlement.limits.versionLimit, plan: entitlement.planKey });
  } catch (error) { return handleRouteError(error); }
}

export async function POST(request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const input = snapshotSchema.parse(await readJson(request));
    const files = parseWebkuProject(input.files) ?? fromWebkuEditorFiles(input.files);
    if (!files) throw new ApiError(422, "invalid_version_files", "Snapshot project tidak valid atau melewati batas ukuran.");
    const entitlement = await getSubscriptionEntitlement(user.id);
    const admin = createSupabaseAdminClient();
    const { data: saved, error } = await admin.rpc("webku_record_version", {
      p_user_id: user.id,
      p_site_id: siteId,
      p_label: input.label,
      p_title: input.title,
      p_files: files,
      p_max_versions: entitlement.limits.versionLimit,
    });
    if (error) {
      if (error.message.includes("site_not_found")) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
      throw new ApiError(503, "version_save_failed", "Snapshot belum dapat disimpan ke riwayat akun.");
    }
    const versions = await loadVersions(siteId, user.id, entitlement.limits.versionLimit);
    return jsonOk({ snapshot: saved, versions, limit: entitlement.limits.versionLimit }, { status: 201 });
  } catch (error) { return handleRouteError(error); }
}
