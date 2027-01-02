import { z } from "zod";

import { ApiError, handleRouteError, jsonOk, readJson, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { getWebkuTemplate } from "@/lib/webku-templates";
import { WEBKU_TEMPLATE_CATALOG } from "@/lib/webku-template-catalog";
import { toWebkuEditorFiles } from "@/lib/webku-project";

export const dynamic = "force-dynamic";
const schema = z.object({ templateId: z.string() }).strict();

export async function POST(request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const input = schema.parse(await readJson(request));
    const templateInfo = WEBKU_TEMPLATE_CATALOG.find((candidate) => candidate.id === input.templateId);
    if (!templateInfo) throw new ApiError(422, "invalid_template", "Template yang dipilih tidak tersedia.");
    const entitlement = await getSubscriptionEntitlement(user.id);
    if (entitlement.planKey === "free") throw new ApiError(403, "feature_locked", "Template WebKu tersedia mulai paket Essential.");
    const { siteId } = await params;
    const admin = createSupabaseAdminClient();
    const { data: site, error } = await admin.from("webku_sites").select("id,status").eq("id", siteId).eq("user_id", user.id).maybeSingle();
    if (error) throw new ApiError(503, "webku_unavailable", "Status website belum dapat diperiksa.");
    if (!site) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    if (site.status === "deploying") throw new ApiError(409, "publish_in_progress", "Tunggu publikasi selesai sebelum mengganti template.");
    const project = getWebkuTemplate(templateInfo.id);
    const files = project ? toWebkuEditorFiles(project) : null;
    if (!files) throw new ApiError(503, "template_unavailable", "Template belum dapat dimuat.");
    return jsonOk({ templateId: templateInfo.id, files, plan: entitlement.planKey });
  } catch (error) {
    return handleRouteError(error);
  }
}
