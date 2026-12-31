import { z } from "zod";
import { ApiError, handleRouteError, jsonOk, readJson, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { validateSubdomain } from "@/lib/webku";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const createSchema = z.object({ subdomain: z.string().min(1).max(80), title: z.string().trim().min(1).max(80) }).strict();

export async function GET() {
  try {
    const { user } = await requireApiSession();
    const admin = createSupabaseAdminClient();
    const [{ data: sites, error }, { data: connection, error: connectionError }] = await Promise.all([
      admin.from("webku_sites").select("id,user_id,subdomain,title,files,status,vercel_project_id,deployment_id,deployment_url,last_error,published_at,disabled_at,created_at,updated_at").eq("user_id", user.id).order("created_at", { ascending: false }),
      admin.from("webku_vercel_connections").select("vercel_username,connected_at").eq("user_id", user.id).maybeSingle(),
    ]);
    if (error || connectionError) throw new ApiError(503, "webku_unavailable", "Data WebKu belum bisa dimuat.");
    return jsonOk({ sites: sites ?? [], vercel: connection ? { connected: true, username: connection.vercel_username, connectedAt: connection.connected_at } : { connected: false, username: null, connectedAt: null } });
  } catch (error) { return handleRouteError(error); }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireApiSession();
    const input = createSchema.parse(await readJson(request));
    const subdomain = validateSubdomain(input.subdomain);
    if (!subdomain) throw new ApiError(422, "invalid_subdomain", "Nama subdomain 3–32 karakter; gunakan huruf kecil, angka, atau tanda hubung. Nama www, admin, login, api, dan support tidak dapat dipakai.");
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("webku_create_site", { p_user_id: user.id, p_subdomain: subdomain, p_title: input.title });
    if (error) {
      if (error.message.includes("site_limit")) throw new ApiError(409, "site_limit", "Maksimal 3 website WebKu per akun.");
      if (error.code === "23505") throw new ApiError(409, "subdomain_taken", "Nama subdomain itu sudah dipakai. Coba nama lain.");
      throw new ApiError(503, "webku_unavailable", "Website belum dapat dibuat. Pastikan migration WebKu sudah diterapkan.");
    }
    return jsonOk({ site: data }, { status: 201 });
  } catch (error) { return handleRouteError(error); }
}
