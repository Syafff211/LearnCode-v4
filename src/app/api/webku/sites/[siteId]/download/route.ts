import { zipSync } from "fflate";

import { ApiError, handleRouteError, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { isPaidPlanKey } from "@/lib/subscription/plans";
import { parseWebkuProject } from "@/lib/webku-project";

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
    if (!isPaidPlanKey(entitlement.planKey)) throw new ApiError(403, "feature_locked", "Unduh ZIP tersedia mulai paket Essential.");
    const { siteId } = await params;
    const admin = createSupabaseAdminClient();
    const { data: site, error } = await admin.from("webku_sites").select("id,subdomain,files").eq("id", siteId).eq("user_id", user.id).maybeSingle();
    if (error) throw new ApiError(503, "webku_unavailable", "File website belum dapat dimuat.");
    if (!site) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    const project = parseWebkuProject(site.files);
    if (!project) throw new ApiError(422, "invalid_project", "Struktur project tidak valid untuk diunduh.");

    const defaults = {
      "index.html": "<!doctype html>\n<html lang=\"id\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Website WebKu</title>\n  <link rel=\"stylesheet\" href=\"styles.css\">\n</head>\n<body>\n  <main><h1>Website WebKu</h1></main>\n  <script src=\"script.js\" defer></script>\n</body>\n</html>\n",
      "styles.css": "/* Tulis gaya website kamu di sini. */\n",
      "script.js": "// Tulis interaksi website kamu di sini.\n",
    };
    const entries = Object.fromEntries(Object.entries(defaults).map(([path, fallback]) => {
      const sourcePath = path === "index.html" ? "index.html" : path;
      const data = project.files[sourcePath];
      return [path, new TextEncoder().encode(typeof data === "string" && !data.startsWith("data:") ? data : fallback)];
    }));
    const archive = zipSync(entries, { level: 6 });
    return new Response(archive, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename=\"${safeFilename(site.subdomain)}.zip\"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
