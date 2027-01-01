import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const WEBKU_DOMAIN = "learncode.web.id";
export const RESERVED_SUBDOMAINS = new Set(["www", "admin", "login", "api", "support"]);
export type WebkuFiles = { html: string; css: string; js: string };
export type WebkuSite = {
  id: string; user_id: string; subdomain: string; title: string; files: WebkuFiles;
  status: "draft" | "deploying" | "published" | "disabled" | "error";
  vercel_project_id: string | null; deployment_id: string | null; deployment_url: string | null;
  cloudflare_record_ids: string[]; last_error: string | null; published_at: string | null;
  disabled_at: string | null; created_at: string; updated_at: string;
};

export function parseWebkuFiles(value: unknown): WebkuFiles | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (!["html", "css", "js"].every((key) => typeof record[key] === "string")) return null;
  const files = { html: record.html as string, css: record.css as string, js: record.js as string };
  if (Buffer.byteLength(JSON.stringify(files), "utf8") > 90_000) return null;
  return files;
}

export function validateSubdomain(value: string): string | null {
  const slug = value.trim().toLowerCase();
  if (slug.length < 3 || slug.length > 32 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) return null;
  if (RESERVED_SUBDOMAINS.has(slug)) return null;
  return slug;
}

function encryptionKey(): Buffer {
  const value = process.env.WEBKU_TOKEN_ENCRYPTION_KEY?.trim();
  if (!value) throw new Error("WEBKU_TOKEN_ENCRYPTION_KEY is not configured");
  const key = /^[a-f\d]{64}$/i.test(value) ? Buffer.from(value, "hex") : Buffer.from(value, "base64");
  if (key.length !== 32) throw new Error("WEBKU_TOKEN_ENCRYPTION_KEY must be 32 bytes (base64 or 64 hex chars)");
  return key;
}

export function encryptVercelToken(token: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function decryptVercelToken(payload: string): string {
  const [iv, tag, encrypted] = payload.split(".");
  if (!iv || !tag || !encrypted) throw new Error("Invalid encrypted Vercel token");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8");
}

export async function getVercelToken(userId: string): Promise<{ token: string; teamId: string | null; userId: string | null; username: string | null } | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("webku_vercel_connections").select("encrypted_access_token,team_id,vercel_user_id,vercel_username,installation_id,token_expires_at").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  let token = decryptVercelToken(data.encrypted_access_token);
  const expiresAt = data.token_expires_at ? Date.parse(data.token_expires_at) : 0;
  if (data.installation_id && expiresAt > 0 && expiresAt < Date.now() + 5 * 60_000) {
    const clientId = process.env.VERCEL_OAUTH_CLIENT_ID?.trim();
    const clientSecret = process.env.VERCEL_OAUTH_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) throw new Error("Vercel OAuth credentials are required to renew this access token");
    const response = await fetch("https://api.vercel.com/v2/oauth/access_token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", installation_id: data.installation_id, client_id: clientId, client_secret: clientSecret }), cache: "no-store",
    });
    const renewed = await response.json() as { access_token?: string; expires_in?: number; team_id?: string | null };
    if (!response.ok || !renewed.access_token) throw new ProviderError("Unable to renew the Vercel access token", response.status);
    token = renewed.access_token;
    const nextExpiry = renewed.expires_in ? new Date(Date.now() + renewed.expires_in * 1000).toISOString() : null;
    const { error: updateError } = await admin.from("webku_vercel_connections").update({ encrypted_access_token: encryptVercelToken(token), token_expires_at: nextExpiry, team_id: renewed.team_id ?? data.team_id, updated_at: new Date().toISOString() }).eq("user_id", userId);
    if (updateError) throw new Error("Unable to store the renewed Vercel access token");
  }
  return { token, teamId: data.team_id, userId: data.vercel_user_id, username: data.vercel_username };
}

export class ProviderError extends Error {
  constructor(message: string, readonly status?: number) { super(message); }
}

export async function vercelRequest<T>(token: string, path: string, init: RequestInit = {}, teamId?: string | null): Promise<T> {
  const url = new URL(path, "https://api.vercel.com");
  if (teamId) url.searchParams.set("teamId", teamId);
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const body = await response.json().catch(() => ({})) as { error?: { message?: string }; message?: string };
  if (!response.ok) throw new ProviderError(body.error?.message ?? body.message ?? `Vercel API error (${response.status})`, response.status);
  return body as T;
}

function cloudflareConfig() {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const zone = process.env.CLOUDFLARE_ZONE_ID?.trim();
  if (!token || !zone) throw new Error("Cloudflare DNS credentials are not configured");
  return { token, zone };
}

export async function createCloudflareRecord(record: { type: "CNAME" | "TXT"; name: string; content: string; comment: string }): Promise<string> {
  const { token, zone } = cloudflareConfig();
  const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/dns_records`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ...record, ttl: 1, ...(record.type === "CNAME" ? { proxied: false } : {}) }), cache: "no-store",
  });
  const result = await response.json() as { success?: boolean; result?: { id?: string }; errors?: { message?: string }[] };
  if (!response.ok || !result.success || !result.result?.id) throw new ProviderError(result.errors?.[0]?.message ?? `Cloudflare API error (${response.status})`, response.status);
  return result.result.id;
}

export async function ensureCloudflareRecord(
  record: { type: "CNAME" | "TXT"; name: string; content: string; comment: string },
): Promise<{ id: string; created: boolean }> {
  const { token, zone } = cloudflareConfig();
  const url = new URL(`https://api.cloudflare.com/client/v4/zones/${zone}/dns_records`);
  url.searchParams.set("name", record.name);
  url.searchParams.set("per_page", "100");
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  const result = await response.json().catch(() => ({})) as {
    success?: boolean;
    result?: { id?: string; type?: string; name?: string; content?: string }[];
    errors?: { message?: string }[];
  };
  if (!response.ok || !result.success) throw new ProviderError(result.errors?.[0]?.message ?? `Cloudflare DNS lookup failed (${response.status})`, response.status);

  const normalizeName = (name: string) => name.toLowerCase().replace(/\.$/, "");
  const normalizeContent = (type: string, content: string) => type.toUpperCase() === "CNAME" ? content.toLowerCase().replace(/\.$/, "") : content;
  const existing = (result.result ?? []).filter((item) => item.name && normalizeName(item.name) === normalizeName(record.name));
  const sameRecord = existing.find((item) => item.id && item.type?.toUpperCase() === record.type && item.content !== undefined && normalizeContent(record.type, item.content) === normalizeContent(record.type, record.content));
  if (sameRecord?.id) return { id: sameRecord.id, created: false };

  if (record.type === "CNAME" && existing.some((item) => ["A", "AAAA", "CNAME"].includes(item.type?.toUpperCase() ?? ""))) {
    throw new ProviderError(`Cloudflare already has an A, AAAA, or CNAME record for ${record.name} with a different destination. The existing record was left untouched.`, 409);
  }

  return { id: await createCloudflareRecord(record), created: true };
}

export async function deleteCloudflareRecord(id: string): Promise<void> {
  const { token, zone } = cloudflareConfig();
  const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/dns_records/${encodeURIComponent(id)}`, {
    method: "DELETE", headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
  });
  if (response.status === 404) return;
  const result = await response.json().catch(() => ({})) as { success?: boolean; errors?: { message?: string }[] };
  if (!response.ok || result.success === false) throw new ProviderError(result.errors?.[0]?.message ?? `Cloudflare delete error (${response.status})`, response.status);
}

export async function createStaticDeployment(token: string, teamId: string | null, projectId: string, projectName: string, files: WebkuFiles, siteId: string) {
  const html = files.html.replace(/<\/script/gi, "<\\/script");
  const style = `<style>\n${files.css.replace(/<\/style/gi, "<\\/style")}\n</style>`;
  const script = `<script>\n${files.js.replace(/<\/script/gi, "<\\/script")}\n</script>`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is required to publish a WebKu site");
  const reportUrl = new URL(`/webku/report/${encodeURIComponent(siteId)}`, appUrl).toString();
  const reportFooter = `<footer style="margin:2rem auto 1rem;padding:0 1rem;text-align:center;font:12px system-ui,sans-serif;color:#777"><a href="${reportUrl}" rel="noopener noreferrer">Laporkan penyalahgunaan</a></footer>`;
  let document = html;
  if (/<\/head\s*>/i.test(document)) document = document.replace(/<\/head\s*>/i, `${style}</head>`);
  else document = `${style}${document}`;
  if (/<\/body\s*>/i.test(document)) document = document.replace(/<\/body\s*>/i, `${script}${reportFooter}</body>`);
  else document += `${script}${reportFooter}`;
  const { id, url, readyState } = await vercelRequest<{ id: string; url: string; readyState: string }>(token, "/v13/deployments?skipAutoDetectionConfirmation=1", {
    method: "POST",
    body: JSON.stringify({
      name: projectName, project: projectId, target: "production",
      files: [{ file: "index.html", data: document, encoding: "utf-8" }],
      projectSettings: { framework: null, buildCommand: null, installCommand: null, outputDirectory: null, devCommand: null },
    }),
  }, teamId);
  return { id, url, readyState };
}

export async function unpublishWebkuSite(site: WebkuSite, userId: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  let tokenInfo: Awaited<ReturnType<typeof getVercelToken>> = null;
  if (site.vercel_project_id) tokenInfo = await getVercelToken(userId);
  // Remove DNS first so an interrupted cleanup immediately stops serving the site.
  for (const recordId of site.cloudflare_record_ids ?? []) await deleteCloudflareRecord(recordId);
  if (site.vercel_project_id && !tokenInfo) {
    await admin.from("webku_sites").update({ status: "disabled", cloudflare_record_ids: [], disabled_at: new Date().toISOString(), last_error: "Reconnect Vercel to remove its project domain and deployment." }).eq("id", site.id).eq("user_id", userId);
    throw new Error("DNS was removed, but reconnect Vercel to detach the project domain.");
  }
  if (site.vercel_project_id && tokenInfo) {
    await removeVercelDomain(tokenInfo.token, tokenInfo.teamId, site.vercel_project_id, `${site.subdomain}.${WEBKU_DOMAIN}`);
    if (site.deployment_id) await removeVercelDeployment(tokenInfo.token, tokenInfo.teamId, site.deployment_id);
  }
  const { error } = await admin.from("webku_sites").update({
    status: "draft", cloudflare_record_ids: [], deployment_id: null, deployment_url: null,
    published_at: null, disabled_at: null, last_error: null,
  }).eq("id", site.id).eq("user_id", userId);
  if (error) throw new Error("Unable to update WebKu site state");
}

export async function removeVercelProject(token: string, teamId: string | null, projectId: string): Promise<void> {
  const url = new URL(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}`);
  if (teamId) url.searchParams.set("teamId", teamId);
  const response = await fetch(url, { method: "DELETE", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (response.status === 404) return;
  if (!response.ok) throw new ProviderError(`Vercel project removal failed (${response.status})`, response.status);
}

export async function removeVercelDeployment(token: string, teamId: string | null, deploymentId: string): Promise<void> {
  const url = new URL(`https://api.vercel.com/v13/deployments/${encodeURIComponent(deploymentId)}`);
  if (teamId) url.searchParams.set("teamId", teamId);
  const response = await fetch(url, { method: "DELETE", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (response.status === 404) return;
  if (!response.ok) throw new ProviderError(`Vercel deployment removal failed (${response.status})`, response.status);
}

export async function removeVercelDomain(token: string, teamId: string | null, projectId: string, domain: string): Promise<void> {
  const url = new URL(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(domain)}`);
  if (teamId) url.searchParams.set("teamId", teamId);
  const response = await fetch(url, { method: "DELETE", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (response.status === 404) return;
  if (!response.ok) throw new ProviderError(`Vercel domain removal failed (${response.status})`, response.status);
}

export type VercelProjectDomain = {
  verified?: boolean;
  verification?: { type: string; domain: string; value: string }[];
};

async function getProjectDomain(token: string, teamId: string | null, projectId: string, domain: string): Promise<VercelProjectDomain | null> {
  try {
    return await vercelRequest<VercelProjectDomain>(token, `/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(domain)}`, {}, teamId);
  } catch (error) {
    if (error instanceof ProviderError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Attach the WebKu hostname to its project. Reuse an existing attachment on that
 * project, or move it only from another project with this site's generated project name.
 * Never detach the hostname from an unrelated project automatically.
 */
export async function ensureWebkuProjectDomain(
  token: string,
  teamId: string | null,
  projectId: string,
  projectName: string,
  domain: string,
): Promise<VercelProjectDomain & { attachedByRequest: boolean }> {
  const domainPath = `/v9/projects/${encodeURIComponent(projectId)}/domains`;
  const existing = await getProjectDomain(token, teamId, projectId, domain);
  if (existing) return { ...existing, attachedByRequest: false };

  const attach = () => vercelRequest<VercelProjectDomain>(token, domainPath, {
    method: "POST", body: JSON.stringify({ name: domain }),
  }, teamId);

  try {
    return { ...(await attach()), attachedByRequest: true };
  } catch (error) {
    const conflict = error instanceof ProviderError && /already in use|already assigned|already exists/i.test(error.message);
    if (!conflict) throw error;

    // Another concurrent publish may have attached it to the intended project.
    const attachedToTarget = await getProjectDomain(token, teamId, projectId, domain);
    if (attachedToTarget) return { ...attachedToTarget, attachedByRequest: false };

    const { projects = [] } = await vercelRequest<{ projects?: { id?: string; name?: string }[] }>(
      token,
      `/v9/projects?limit=100&search=${encodeURIComponent(projectName)}`,
      {},
      teamId,
    );
    for (const candidate of projects) {
      if (!candidate.id || candidate.id === projectId || candidate.name !== projectName) continue;
      const staleAttachment = await getProjectDomain(token, teamId, candidate.id, domain);
      if (!staleAttachment) continue;
      await removeVercelDomain(token, teamId, candidate.id, domain);
      return { ...(await attach()), attachedByRequest: true };
    }

    throw new ProviderError(
      `Domain ${domain} is already attached to a different Vercel project. WebKu could not safely move it because it is not attached to an older WebKu project for this site.`,
      error.status,
    );
  }
}
