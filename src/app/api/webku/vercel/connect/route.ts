import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiError, handleRouteError, requireApiSession } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiSession();
    const clientId = process.env.VERCEL_OAUTH_CLIENT_ID?.trim();
    const redirectUri = process.env.VERCEL_OAUTH_REDIRECT_URI?.trim() || `${process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "")}/api/webku/vercel/callback`;
    if (!clientId || !redirectUri || redirectUri.includes("undefined")) throw new ApiError(503, "vercel_not_configured", "Integrasi OAuth Vercel belum dikonfigurasi.");
    const state = randomBytes(32).toString("base64url");
    const url = new URL("https://vercel.com/oauth/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("response_type", "code");
    const response = NextResponse.redirect(url);
    response.cookies.set("webku_vercel_oauth_state", state, { httpOnly: true, secure: redirectUri.startsWith("https://"), sameSite: "lax", path: "/api/webku/vercel/callback", maxAge: 600 });
    return response;
  } catch (error) { return handleRouteError(error); }
}
