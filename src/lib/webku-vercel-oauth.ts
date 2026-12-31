const VERCEL_INSTALL_BASE = "https://vercel.com";

export function buildVercelIntegrationInstallUrl(slug: string, state: string): URL {
  const normalizedSlug = slug.trim();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(normalizedSlug)) {
    throw new Error("Invalid Vercel integration slug");
  }
  if (!state) throw new Error("OAuth state is required");

  const url = new URL(`/integrations/${normalizedSlug}/new`, VERCEL_INSTALL_BASE);
  url.searchParams.set("state", state);
  return url;
}

export function getSafeVercelCompletionUrl(value: string | null): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "vercel.com" ? url : null;
  } catch {
    return null;
  }
}
