import { ApiError, handleRouteError, jsonOk, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { createWebkuDeployment, deleteCloudflareRecord, ensureCloudflareRecord, ensureWebkuProjectDomain, getVercelToken, parseWebkuFiles, ProviderError, removeVercelDeployment, removeVercelDomain, unpublishWebkuSite, vercelRequest, WEBKU_DOMAIN, type WebkuSite } from "@/lib/webku";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function verifyVercelDomain(token: string, teamId: string | null, projectId: string, domain: string) {
  const delays = [1_500, 3_000, 5_000, 8_000];
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await vercelRequest(token, `/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(domain)}/verify`, { method: "POST", body: JSON.stringify({}) }, teamId);
    } catch (error) {
      const isDnsPropagationDelay = error instanceof ProviderError && error.message.toLowerCase().includes("missing required txt record");
      if (!isDnsPropagationDelay || attempt >= delays.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}

async function ownedSite(siteId: string, userId: string): Promise<WebkuSite> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("webku_sites").select("*").eq("id", siteId).eq("user_id", userId).maybeSingle();
  if (error) throw new ApiError(503, "webku_unavailable", "Data website belum bisa dimuat.");
  if (!data) throw new ApiError(404, "site_not_found", "Website tidak ditemukan.");
  const project = parseWebkuFiles(data.files);
  if (!project) throw new ApiError(503, "webku_project_invalid", "File project WebKu tidak valid. Simpan ulang proyek sebelum publish.");
  const site = { ...data, files: project } as WebkuSite;
  if (site.status === "deploying" && Date.now() - Date.parse(site.updated_at) > 2 * 60_000) {
    await admin.from("webku_sites").update({ status: "error", last_error: "Publikasi sebelumnya berhenti sebelum selesai. Periksa kembali atau coba lagi." }).eq("id", site.id).eq("user_id", userId).eq("status", "deploying");
    site.status = "error";
  }
  return site;
}

export async function GET(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const site = await ownedSite(siteId, user.id);
    let deploymentState: string | null = null;
    if (site.deployment_id) {
      const connection = await getVercelToken(user.id);
      if (connection) {
        try {
          const deployment = await vercelRequest<{ readyState?: string }>(connection.token, `/v13/deployments/${encodeURIComponent(site.deployment_id)}`, {}, connection.teamId);
          deploymentState = deployment.readyState ?? null;
        } catch { deploymentState = "UNKNOWN"; }
      }
    }
    return jsonOk({ status: site.status, deploymentState, url: site.deployment_url, domain: site.status === "published" ? `https://${site.subdomain}.${WEBKU_DOMAIN}` : null, lastError: site.last_error });
  } catch (error) { return handleRouteError(error); }
}

export async function POST(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  const admin = createSupabaseAdminClient();
  let site: WebkuSite | null = null;
  let tokenInfo: Awaited<ReturnType<typeof getVercelToken>> = null;
  const dnsRecords: string[] = [];
  let projectId: string | null = null;
  let deploymentId: string | null = null;
  let deploymentUrl: string | null = null;
  let deploymentCleanupFailed = false;
  let domainAdded = false;
  let userId = "";
  let wasPublished = false;
  let previousDeploymentId: string | null = null;
  let previousDeploymentUrl: string | null = null;
  let previousDnsRecordIds: string[] = [];
  try {
    const session = await requireApiSession();
    userId = session.user.id;
    const { siteId } = await params;
    site = await ownedSite(siteId, userId);
    const entitlement = await getSubscriptionEntitlement(userId);
    const { count: siteCount, error: siteCountError } = await admin.from("webku_sites").select("id", { count: "exact", head: true }).eq("user_id", userId);
    if (siteCountError || siteCount === null) throw new ApiError(503, "webku_unavailable", "Batas website belum dapat diperiksa.");
    if (siteCount > entitlement.limits.webSlots) return handleRouteError(new ApiError(409, "site_limit", `Paket ${entitlement.planName} mendukung ${entitlement.limits.webSlots} website. Kurangi jumlah website dahulu sebelum memublikasikan.`));
    wasPublished = site.status === "published";
    previousDeploymentId = site.deployment_id;
    previousDeploymentUrl = site.deployment_url;
    previousDnsRecordIds = [...(site.cloudflare_record_ids ?? [])];
    tokenInfo = await getVercelToken(userId);
    if (!tokenInfo) throw new ApiError(409, "vercel_not_connected", "Hubungkan akun Vercel terlebih dahulu.");
    const domain = `${site.subdomain}.${WEBKU_DOMAIN}`;
    const projectName = `webku-${site.subdomain}-${site.id.slice(0, 6)}`;

    const { data: locked, error: lockError } = await admin.from("webku_sites").update({ status: "deploying", last_error: null }).eq("id", site.id).eq("user_id", userId).eq("status", site.status).select("id").maybeSingle();
    if (lockError || !locked) throw new ApiError(409, "publish_in_progress", "Publikasi sedang berjalan. Tunggu sebentar lalu periksa statusnya.");

    let projectIdValue = site.vercel_project_id;
    if (projectIdValue) {
      try {
        await vercelRequest(tokenInfo.token, `/v9/projects/${encodeURIComponent(projectIdValue)}`, {}, tokenInfo.teamId);
      } catch (error) {
        if (!(error instanceof ProviderError) || error.status !== 404) throw error;
        projectIdValue = null;
      }
    }
    if (!projectIdValue) {
      // Recover an existing exact-name WebKu project before creating a replacement.
      const { projects = [] } = await vercelRequest<{ projects?: { id?: string; name?: string }[] }>(
        tokenInfo.token,
        `/v9/projects?limit=100&search=${encodeURIComponent(projectName)}`,
        {},
        tokenInfo.teamId,
      );
      projectIdValue = projects.find((candidate) => candidate.id && candidate.name === projectName)?.id ?? null;
      if (!projectIdValue) {
        const project = await vercelRequest<{ id?: string }>(tokenInfo.token, "/v10/projects", {
          method: "POST", body: JSON.stringify({ name: projectName, framework: null, publicSource: false }),
        }, tokenInfo.teamId);
        projectIdValue = project.id ?? null;
      }
      if (!projectIdValue) throw new Error("Vercel did not return a project id");
      await admin.from("webku_sites").update({ vercel_project_id: projectIdValue }).eq("id", site.id).eq("user_id", userId);
    }
    projectId = projectIdValue;
    const deployment = await createWebkuDeployment(tokenInfo.token, tokenInfo.teamId, projectId, projectName, site.files, site.id, entitlement.limits.webkuVisitorStats, entitlement.planKey === "free" || site.watermark_enabled !== false);
    deploymentId = deployment.id;
    deploymentUrl = `https://${deployment.url}`;
    await admin.from("webku_sites").update({ deployment_id: deployment.id, deployment_url: deploymentUrl }).eq("id", site.id).eq("user_id", userId);

    // Wait for Vercel's remote builder before switching the public WebKu domain.
    let readyState = deployment.readyState;
    for (let attempt = 0; readyState !== "READY" && readyState !== "ERROR" && readyState !== "CANCELED" && attempt < 28; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const status = await vercelRequest<{ readyState?: string }>(tokenInfo.token, `/v13/deployments/${encodeURIComponent(deployment.id)}`, {}, tokenInfo.teamId);
      readyState = status.readyState ?? readyState;
    }
    if (readyState === "ERROR" || readyState === "CANCELED") throw new Error("Build Vercel gagal atau dibatalkan. Periksa konfigurasi framework dan file project.");
    if (readyState !== "READY") throw new Error("Build masih berjalan melewati batas tunggu. Tunggu sebentar lalu coba publish lagi.");

    const added = await ensureWebkuProjectDomain(tokenInfo.token, tokenInfo.teamId, projectId, projectName, domain);
    domainAdded = added.attachedByRequest;
    const saveDnsRecord = async (record: { type: "CNAME" | "TXT"; name: string; content: string; comment: string }) => {
      const ensured = await ensureCloudflareRecord(record);
      if (!ensured.created) return;
      dnsRecords.push(ensured.id);
      const { error } = await admin.from("webku_sites").update({ cloudflare_record_ids: [...previousDnsRecordIds, ...dnsRecords] }).eq("id", site!.id).eq("user_id", userId);
      if (error) throw new Error("Unable to track the created WebKu DNS record");
    };
    for (const verification of added.verification ?? []) {
      if (verification.type.toUpperCase() !== "TXT") continue;
      if (!(verification.domain === WEBKU_DOMAIN || verification.domain.endsWith(`.${WEBKU_DOMAIN}`))) throw new Error("Unexpected Vercel DNS verification hostname");
      await saveDnsRecord({ type: "TXT", name: verification.domain, content: verification.value, comment: `LearnCode WebKu verification ${site.id}` });
    }
    const cname = process.env.WEBKU_VERCEL_CNAME_TARGET?.trim() || "cname.vercel-dns.com";
    await saveDnsRecord({ type: "CNAME", name: domain, content: cname, comment: `LearnCode WebKu ${site.id}` });
    if (added.verified === false) {
      // Cloudflare has accepted the TXT record, but DNS resolvers may take a few seconds to see it.
      await verifyVercelDomain(tokenInfo.token, tokenInfo.teamId, projectId, domain);
    }
    const { error: publishStateError } = await admin.from("webku_sites").update({
      status: "published", analytics_enabled: deployment.analyticsEnabled, cloudflare_record_ids: [...previousDnsRecordIds, ...dnsRecords],
      deployment_id: deployment.id, deployment_url: deploymentUrl,
      last_error: null, published_at: new Date().toISOString(), disabled_at: null,
    }).eq("id", site.id).eq("user_id", userId);
    if (publishStateError) throw new Error("Unable to save the published WebKu deployment");

    // Vercel deployments are immutable. After the replacement is READY and recorded,
    // remove the previous deployment so repeated publishes do not retain every version.
    if (previousDeploymentId && previousDeploymentId !== deployment.id) {
      try {
        await removeVercelDeployment(tokenInfo.token, tokenInfo.teamId, previousDeploymentId);
      } catch (cleanupError) {
        console.error("Unable to remove the previous WebKu deployment after republish", cleanupError);
      }
    }
    return jsonOk({ published: true, domain: `https://${domain}`, deploymentUrl: `https://${deployment.url}`, deploymentState: readyState });
  } catch (error) {
    if (tokenInfo && projectId && site && domainAdded) {
      try { await removeVercelDomain(tokenInfo.token, tokenInfo.teamId, projectId, `${site.subdomain}.${WEBKU_DOMAIN}`); } catch { /* leave the original failure as the user-facing result */ }
    }
    if (tokenInfo && deploymentId) {
      try { await removeVercelDeployment(tokenInfo.token, tokenInfo.teamId, deploymentId); } catch { deploymentCleanupFailed = true; }
    }
    const orphanDnsRecords: string[] = [];
    for (const id of dnsRecords) {
      try { await deleteCloudflareRecord(id); } catch { orphanDnsRecords.push(id); }
    }
    if (site && userId) {
      const restorePreviousPublishedSite = wasPublished && Boolean(previousDeploymentId) && !domainAdded;
      await admin.from("webku_sites").update({
        status: restorePreviousPublishedSite ? "published" : "error",
        cloudflare_record_ids: [...previousDnsRecordIds, ...orphanDnsRecords],
        deployment_id: restorePreviousPublishedSite ? previousDeploymentId : deploymentId && deploymentCleanupFailed ? deploymentId : null,
        deployment_url: restorePreviousPublishedSite ? previousDeploymentUrl : deploymentId && deploymentCleanupFailed ? deploymentUrl : null,
        last_error: error instanceof Error ? error.message.slice(0, 500) : "publish_failed",
      }).eq("id", site.id).eq("user_id", userId);
    }
    if (error instanceof ApiError) return handleRouteError(error);
    if (error instanceof Error && error.message.startsWith("Watermark LearnCode tidak dapat disisipkan")) return handleRouteError(new ApiError(422, "watermark_injection_unsupported", error.message));
    if (error instanceof ProviderError && error.status === 403) return handleRouteError(new ApiError(403, "vercel_permission", "Vercel menolak operasi ini. Pastikan akun yang terhubung memiliki izin membuat project dan deployment."));
    return handleRouteError(new ApiError(502, "publish_failed", "Publikasi belum berhasil. Periksa koneksi Vercel dan DNS, lalu coba lagi."));
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ siteId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { siteId } = await params;
    const site = await ownedSite(siteId, user.id);
    if (site.status === "deploying") throw new ApiError(409, "publish_in_progress", "Tunggu publikasi selesai sebelum melakukan unpublish.");
    await unpublishWebkuSite(site, user.id);
    return jsonOk({ unpublished: true });
  } catch (error) {
    if (error instanceof Error && !(error instanceof ApiError)) return handleRouteError(new ApiError(502, "unpublish_failed", error.message.includes("reconnect") ? error.message : "Domain belum berhasil diputus. Coba lagi beberapa saat."));
    return handleRouteError(error);
  }
}
