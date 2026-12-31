import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiError, handleRouteError, requireApiSession } from "@/lib/api";
import { buildVercelIntegrationInstallUrl } from "@/lib/webku-vercel-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiSession();
    const integrationSlug = process.env.VERCEL_INTEGRATION_SLUG?.trim();
    const clientId = process.env.VERCEL_OAUTH_CLIENT_ID?.trim();
    const clientSecret = process.env.VERCEL_OAUTH_CLIENT_SECRET?.trim();
    const redirectUri = process.env.VERCEL_OAUTH_REDIRECT_URI?.trim() || `${process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "")}/api/webku/vercel/callback`;
    if (!integrationSlug || !clientId || !clientSecret || !redirectUri || redirectUri.includes("undefined")) {
      throw new ApiError(503, "vercel_not_configured", "Slug dan kredensial integrasi Vercel belum dikonfigurasi.");
    }
    const state = randomBytes(32).toString("base64url");
    // Connectable-account integrations must be installed through this Vercel
    // route so users can choose a personal account/team and project scope.
    const url = buildVercelIntegrationInstallUrl(integrationSlug, state);
    const response = NextResponse.redirect(url);
    response.cookies.set("webku_vercel_oauth_state", state, { httpOnly: true, secure: redirectUri.startsWith("https://"), sameSite: "lax", path: "/api/webku/vercel/callback", maxAge: 600 });
    return response;
  } catch (error) { return handleRouteError(error); }
}
