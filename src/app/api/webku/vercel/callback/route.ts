import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { encryptVercelToken } from "@/lib/webku";
import { getSafeVercelCompletionUrl } from "@/lib/webku-vercel-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const redirectUrl = new URL("/webku", process.env.NEXT_PUBLIC_APP_URL || url.origin);
  const clearState = (response: NextResponse) => response.cookies.set("webku_vercel_oauth_state", "", { httpOnly: true, secure: url.protocol === "https:", sameSite: "lax", path: "/api/webku/vercel/callback", maxAge: 0 });
  let installationNext: URL | null = null;
  try {
    const session = await requireApiSession();
    const cookieState = cookieStore.get("webku_vercel_oauth_state")?.value;
    const returnedState = url.searchParams.get("state");
    const code = url.searchParams.get("code");
    const authorizationError = url.searchParams.get("error");
    if (authorizationError) {
      const description = url.searchParams.get("error_description");
      throw new Error(description || "Vercel authorization was canceled or denied.");
    }
    if (!cookieState || !returnedState || cookieState !== returnedState || !code) throw new Error("Vercel installation did not complete. Please start again from WebKu.");
    installationNext = getSafeVercelCompletionUrl(url.searchParams.get("next"));
    const clientId = process.env.VERCEL_OAUTH_CLIENT_ID?.trim();
    const clientSecret = process.env.VERCEL_OAUTH_CLIENT_SECRET?.trim();
    const redirectUri = process.env.VERCEL_OAUTH_REDIRECT_URI?.trim() || `${process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "")}/api/webku/vercel/callback`;
    if (!clientId || !clientSecret || !redirectUri || redirectUri.includes("undefined")) throw new Error("Vercel OAuth credentials are not configured.");
    const tokenResponse = await fetch("https://api.vercel.com/v2/oauth/access_token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri }), cache: "no-store",
    });
    const tokenData = await tokenResponse.json() as { access_token?: string; expires_in?: number; user_id?: string; team_id?: string | null; installation_id?: string };
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error("Vercel authorization code could not be exchanged.");
    if (!tokenData.installation_id || !tokenData.expires_in || tokenData.expires_in <= 0) {
      throw new Error("Enable short-lived Vercel access tokens for this integration, then reconnect your account.");
    }
    let username: string | null = null;
    const userResponse = await fetch("https://api.vercel.com/v2/user", { headers: { Authorization: `Bearer ${tokenData.access_token}` }, cache: "no-store" });
    if (userResponse.ok) {
      const userData = await userResponse.json() as { user?: { username?: string }; username?: string };
      username = userData.user?.username ?? userData.username ?? null;
    }
    const admin = createSupabaseAdminClient();
    const { data: existingConnection, error: connectionError } = await admin.from("webku_vercel_connections").select("vercel_user_id,team_id").eq("user_id", session.user.id).maybeSingle();
    if (connectionError) throw new Error("Unable to verify the existing Vercel account. Try again later.");
    const accountChanged = Boolean(existingConnection && ((existingConnection.vercel_user_id && tokenData.user_id && existingConnection.vercel_user_id !== tokenData.user_id) || existingConnection.team_id !== (tokenData.team_id ?? null)));
    if (accountChanged) {
      const { data: ownedSites, error: sitesError } = await admin.from("webku_sites").select("id,vercel_project_id,deployment_id,cloudflare_record_ids").eq("user_id", session.user.id);
      if (sitesError) throw new Error("Unable to verify the existing Vercel resources. Try again later.");
      const hasLinkedResources = (ownedSites ?? []).some((site) => site.vercel_project_id || site.deployment_id || (site.cloudflare_record_ids ?? []).length > 0);
      if (hasLinkedResources) throw new Error("Unpublish all sites and disconnect the existing Vercel account before switching accounts.");
    }
    const { error } = await admin.from("webku_vercel_connections").upsert({
      user_id: session.user.id, encrypted_access_token: encryptVercelToken(tokenData.access_token),
      team_id: tokenData.team_id ?? null, vercel_user_id: tokenData.user_id ?? null,
      vercel_username: username, installation_id: tokenData.installation_id ?? null,
      token_expires_at: tokenData.expires_in ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) throw new Error("Vercel connection could not be saved.");
    redirectUrl.searchParams.set("vercel", "connected");
  } catch (error) {
    installationNext = null;
    redirectUrl.searchParams.set("vercel", "error");
    redirectUrl.searchParams.set("message", error instanceof Error ? error.message.slice(0, 140) : "connection_failed");
  }
  const response = NextResponse.redirect(installationNext ?? redirectUrl);
  clearState(response);
  return response;
}
