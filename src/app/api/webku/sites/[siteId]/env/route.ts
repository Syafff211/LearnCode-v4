import { z } from "zod";

import { ApiError, handleRouteError, jsonOk, readJson, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getVercelToken, vercelRequest } from "@/lib/webku";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const variableSchema = z.object({
  key: z.string().trim().regex(/^[A-Za-z_][A-Za-z0-9_]{0,63}$/),
  value: z.string().min(1).max(4000),
  target: z.array(z.enum(["production", "preview", "development"])).min(1).max(3),
}).strict();
const deleteSchema = z.object({ envId: z.string().min(1).max(200) }).strict();
type VercelEnv = { id?: string; key?: string; type?: string; target?: string[]; gitBranch?: string | null; createdAt?: number; updatedAt?: number };

async function getSiteProject(siteId: string, userId: string) {
  const admin = createSupabaseAdminClient();
  const { data: site, error } = await admin.from("webku_sites").select("id,vercel_project_id").eq("id", siteId).eq("user_id", userId).maybeSingle();
  if (error) throw new ApiError(503, "webku_unavailable", "Data project WebKu belum bisa dimuat.");
  if (!site) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
  if (!site.vercel_project_id) throw new ApiError(409, "project_not_ready", "Publish website sekali dulu agar project Vercel dibuat.");
  const connection = await getVercelToken(userId);
  if (!connection) throw new ApiError(409, "vercel_not_connected", "Hubungkan akun Vercel terlebih dahulu.");
  return { projectId: site.vercel_project_id as string, connection };
}

function safeEnv(env: VercelEnv) {
  return { id: env.id ?? null, key: env.key ?? "", type: env.type ?? "encrypted", target: env.target ?? [], gitBranch: env.gitBranch ?? null };
}

export async function GET(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const { projectId, connection } = await getSiteProject(siteId, user.id);
    const result = await vercelRequest<{ envs?: VercelEnv[] }>(connection.token, `/v10/projects/${encodeURIComponent(projectId)}/env`, {}, connection.teamId);
    return jsonOk({ variables: (result.envs ?? []).map(safeEnv) });
  } catch (error) {
    if (error instanceof Error && !(error instanceof ApiError)) return handleRouteError(new ApiError(502, "env_list_failed", "Daftar environment variables belum bisa dimuat dari Vercel."));
    return handleRouteError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const input = variableSchema.parse(await readJson(request));
    const { projectId, connection } = await getSiteProject(siteId, user.id);
    const created = await vercelRequest<VercelEnv>(connection.token, `/v10/projects/${encodeURIComponent(projectId)}/env`, {
      method: "POST",
      body: JSON.stringify({ key: input.key, value: input.value, type: "encrypted", target: [...new Set(input.target)], gitBranch: null }),
    }, connection.teamId);
    return jsonOk({ variable: safeEnv(created), note: "Nilai disimpan langsung di Vercel dan tidak dikirim kembali oleh LearnCode." }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && !(error instanceof ApiError)) return handleRouteError(new ApiError(502, "env_create_failed", "Environment variable belum berhasil disimpan di Vercel. Periksa apakah nama variabel itu sudah ada."));
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const { envId } = deleteSchema.parse(await readJson(request));
    const { projectId, connection } = await getSiteProject(siteId, user.id);
    await vercelRequest(connection.token, `/v10/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(envId)}`, { method: "DELETE" }, connection.teamId);
    return jsonOk({ deleted: true });
  } catch (error) {
    if (error instanceof Error && !(error instanceof ApiError)) return handleRouteError(new ApiError(502, "env_delete_failed", "Environment variable belum berhasil dihapus dari Vercel."));
    return handleRouteError(error);
  }
}
