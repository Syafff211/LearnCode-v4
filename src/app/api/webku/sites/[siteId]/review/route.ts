import { z } from "zod";

import { ApiError, handleRouteError, readJson, requireApiSession } from "@/lib/api";
import { runAiTutor } from "@/lib/ai/service";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const reviewSchema = z.object({ code: z.string().trim().min(1).max(8000), conversationId: z.uuid().optional() }).strict();

export async function POST(request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const entitlement = await getSubscriptionEntitlement(user.id);
    if (entitlement.planKey !== "advanced") throw new ApiError(403, "feature_locked", "Review kode AI tersedia di paket Advanced.");
    const { siteId } = await params;
    const admin = createSupabaseAdminClient();
    const { data: site, error } = await admin.from("webku_sites").select("id").eq("id", siteId).eq("user_id", user.id).maybeSingle();
    if (error) throw new ApiError(503, "webku_unavailable", "Kepemilikan website belum dapat diperiksa.");
    if (!site) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
    const input = reviewSchema.parse(await readJson(request));
    const message = [
      "Tinjau semua file WebKu yang disertakan untuk menemukan bug nyata, masalah tampilan di layar HP (termasuk viewport sekitar 320px), dan masalah aksesibilitas (semantik, label, fokus, kontras, serta navigasi keyboard).",
      "Mulai dengan ringkasan temuan yang spesifik dan tingkat dampaknya. Jangan mengarang hasil eksekusi atau menyebut kode sudah diuji. Jangan mengubah fungsi yang tidak terkait.",
      "Jika ada perbaikan yang jelas, setelah temuan berikan satu fenced code block berisi isi LENGKAP untuk setiap file yang benar-benar perlu diubah. Cantumkan path sebagai bagian dari info fence: gunakan `html index.html`, `css styles.css`, `javascript script.js`, atau label bahasa diikuti path relatif yang tepat. Jangan buat kode berubah sendiri: hasil ini hanya usulan untuk ditinjau dan diterapkan pengguna.",
      "Jika tidak ada perbaikan yang diperlukan, jelaskan temuan tanpa blok kode.",
    ].join("\n\n");
    const aiRequest = new Request(request.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "code_review", message, code: input.code, codeLanguage: "html", language: "id", conversationId: input.conversationId }),
      signal: request.signal,
    });
    return await runAiTutor(aiRequest, "code_review", "advanced");
  } catch (error) {
    return handleRouteError(error);
  }
}
