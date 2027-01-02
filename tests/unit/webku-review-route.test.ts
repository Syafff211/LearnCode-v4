import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ plan: "free" as "free" | "essential" | "advanced", runAiTutor: vi.fn() }));
vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, requireApiSession: vi.fn(async () => ({ user: { id: "user-1" } })) };
});
vi.mock("@/lib/subscription/service", () => ({
  getSubscriptionEntitlement: vi.fn(async () => ({ planKey: mocks.plan, planName: mocks.plan, limits: { webSlots: 3, dailyAiQuota: 30, versionLimit: 3, webkuVisitorStats: false }, subscription: null })),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ from: () => ({ select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: { id: "site-1" }, error: null }) }) }),
}));
vi.mock("@/lib/ai/service", () => ({ runAiTutor: mocks.runAiTutor }));

import { POST } from "@/app/api/webku/sites/[siteId]/review/route";

const params = { params: Promise.resolve({ siteId: "site-1" }) };
function request() {
  return new Request("https://learncode.test/api/webku/sites/site-1/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: "index.html:\\n<html></html>" }),
  });
}

beforeEach(() => {
  mocks.plan = "free";
  mocks.runAiTutor.mockReset().mockResolvedValue(new Response("stream", { status: 200 }));
});

describe("WebKu AI code review gate", () => {
  it.each(["free", "essential"] as const)("rejects %s on the server before spending AI quota", async (plan) => {
    mocks.plan = plan;
    const response = await POST(request(), params);
    expect(response.status).toBe(403);
    expect(mocks.runAiTutor).not.toHaveBeenCalled();
  });

  it("routes Advanced requests through the shared code review AI quota pipeline", async () => {
    mocks.plan = "advanced";
    const response = await POST(request(), params);
    expect(response.status).toBe(200);
    expect(mocks.runAiTutor).toHaveBeenCalledOnce();
    const [aiRequest, action, requiredPlan] = mocks.runAiTutor.mock.calls[0] as [Request, string, string];
    const payload = await aiRequest.json() as { action: string; code: string; message: string };
    expect(action).toBe("code_review");
    expect(requiredPlan).toBe("advanced");
    expect(payload).toMatchObject({ action: "code_review", code: "index.html:\\n<html></html>", language: "id" });
    expect(payload.message).toContain("aksesibilitas");
    expect(payload.message).toContain("isi LENGKAP");
  });
});
