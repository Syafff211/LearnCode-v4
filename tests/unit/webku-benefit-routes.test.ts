import { beforeEach, describe, expect, it, vi } from "vitest";
import { unzipSync } from "fflate";

const mocks = vi.hoisted(() => ({
  plan: "free" as "free" | "essential" | "advanced",
  site: {
    id: "site-1",
    subdomain: "contoh",
    status: "published",
    watermark_enabled: true,
    files: { format: "webku-project-v1", files: { "index.html": "<html><body>Halo</body></html>", "styles.css": "body{color:#123}", "script.js": "console.log('hi')" } },
  },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, requireApiSession: vi.fn(async () => ({ user: { id: "user-1" } })) };
});
vi.mock("@/lib/subscription/service", () => ({
  getSubscriptionEntitlement: vi.fn(async () => ({ planKey: mocks.plan, planName: mocks.plan, limits: { webSlots: 3, dailyAiQuota: 30, versionLimit: 3, webkuVisitorStats: false }, subscription: null })),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: () => ({
      select() { return this; },
      update(values: { watermark_enabled: boolean }) { mocks.site.watermark_enabled = values.watermark_enabled; return this; },
      eq() { return this; },
      maybeSingle: async () => ({ data: mocks.site, error: null }),
    }),
  }),
}));
vi.mock("@/lib/webku", () => ({ WEBKU_DOMAIN: "learncode.web.id" }));

import { GET as downloadZip } from "@/app/api/webku/sites/[siteId]/download/route";
import { GET as downloadQr } from "@/app/api/webku/sites/[siteId]/qr/route";
import { POST as applyTemplate } from "@/app/api/webku/sites/[siteId]/template/route";
import { PATCH as setWatermark } from "@/app/api/webku/sites/[siteId]/watermark/route";

const params = { params: Promise.resolve({ siteId: "site-1" }) };

beforeEach(() => {
  mocks.plan = "free";
  mocks.site.status = "published";
});

describe("server-gated WebKu benefits", () => {
  it("denies ZIP, QR, and template source to Free on the server", async () => {
    const zip = await downloadZip(new Request("https://learncode.test"), params);
    const qr = await downloadQr(new Request("https://learncode.test"), params);
    const template = await applyTemplate(new Request("https://learncode.test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templateId: "portfolio" }) }), params);
    expect(zip.status).toBe(403);
    expect(qr.status).toBe(403);
    expect(template.status).toBe(403);
  });

  it.each(["essential", "advanced"] as const)("serves the requested assets for %s", async (plan) => {
    mocks.plan = plan;
    const zip = await downloadZip(new Request("https://learncode.test"), params);
    expect(zip.status).toBe(200);
    expect(zip.headers.get("content-type")).toBe("application/zip");
    const archive = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    expect(Object.keys(archive).sort()).toEqual(["index.html", "script.js", "styles.css"]);
    expect(new TextDecoder().decode(archive["styles.css"])).toBe("body{color:#123}");

    const qr = await downloadQr(new Request("https://learncode.test"), params);
    expect(qr.status).toBe(200);
    expect(qr.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await qr.arrayBuffer()).slice(0, 8)).toEqual(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));

    const template = await applyTemplate(new Request("https://learncode.test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templateId: "portfolio" }) }), params);
    expect(template.status).toBe(200);
    const data = await template.json() as { files: Record<string, string> };
    expect(data.files.html).toContain("Portofolio");
    expect(data.files.css).toContain("@media(max-width:");
  });

  it("forces the watermark for Free and lets Essential change it on the server", async () => {
    const disable = () => new Request("https://learncode.test", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: false }) });
    const free = await setWatermark(disable(), params);
    expect(free.status).toBe(403);
    expect(mocks.site.watermark_enabled).toBe(true);

    mocks.plan = "essential";
    const essential = await setWatermark(disable(), params);
    expect(essential.status).toBe(200);
    expect(await essential.json()).toMatchObject({ watermarkEnabled: false, plan: "essential" });
  });

  it("only permits QR downloads for sites that are Online", async () => {
    mocks.plan = "essential";
    mocks.site.status = "draft";
    const response = await downloadQr(new Request("https://learncode.test"), params);
    expect(response.status).toBe(409);
  });
});
