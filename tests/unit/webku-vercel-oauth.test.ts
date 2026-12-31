import { describe, expect, it } from "vitest";

import { buildVercelIntegrationInstallUrl, getSafeVercelCompletionUrl } from "@/lib/webku-vercel-oauth";

describe("WebKu Vercel connectable-account installation", () => {
  it("uses Vercel's integration install flow and forwards a CSRF state", () => {
    const url = buildVercelIntegrationInstallUrl("webku-learncode", "random-state");
    expect(url.toString()).toBe("https://vercel.com/integrations/webku-learncode/new?state=random-state");
  });

  it("rejects malformed integration slugs", () => {
    expect(() => buildVercelIntegrationInstallUrl("../other", "state")).toThrow("Invalid Vercel integration slug");
  });

  it("allows only HTTPS Vercel completion URLs", () => {
    expect(getSafeVercelCompletionUrl("https://vercel.com/dashboard/integrations")).toEqual(new URL("https://vercel.com/dashboard/integrations"));
    expect(getSafeVercelCompletionUrl("http://vercel.com/complete")).toBeNull();
    expect(getSafeVercelCompletionUrl("https://attacker.example/complete")).toBeNull();
    expect(getSafeVercelCompletionUrl("not-a-url")).toBeNull();
    expect(getSafeVercelCompletionUrl(null)).toBeNull();
  });
});
