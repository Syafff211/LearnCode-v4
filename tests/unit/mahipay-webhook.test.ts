import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ rpc: rpcMock }),
}));

import { POST } from "@/app/api/webhooks/mahipay/route";

const secret = "unit-test-webhook-secret";

function makeRequest(overrides: { timestamp?: string; signature?: string; event?: string; status?: string; environment?: "sandbox" | "production" } = {}) {
  const timestamp = overrides.timestamp ?? String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({
    event: overrides.event ?? "payment.success",
    invoice_id: "inv_test_1001",
    order_id: "LCUNITTEST1001",
    amount: 5_000,
    total_amount: 5_000,
    status: overrides.status ?? "PAID",
    environment: overrides.environment ?? "sandbox",
  });
  const digest = createHmac("sha256", secret).update(`${timestamp}.${body}`, "utf8").digest("hex");
  return new Request("https://learncode.test/api/webhooks/mahipay", {
    method: "POST",
    headers: {
      "X-MahiPay-Timestamp": timestamp,
      "X-MahiPay-Signature": overrides.signature ?? `sha256=${digest}`,
      "Content-Type": "application/json",
    },
    body,
  });
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("MAHIPAY_API_KEY", "pg_test_unit_test_key");
  vi.stubEnv("MAHIPAY_WEBHOOK_SECRET", secret);
  rpcMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function responseJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

describe("MahiPay webhook route", () => {
  it("rejects a bad signature without invoking payment activation", async () => {
    const response = await POST(makeRequest({ signature: `sha256=${"0".repeat(64)}` }));
    expect(response.status).toBe(401);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("rejects a timestamp older than five minutes", async () => {
    const response = await POST(makeRequest({ timestamp: String(Math.floor(Date.now() / 1000) - 301) }));
    expect(response.status).toBe(401);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it.each([
    ["payment.expired", "EXPIRED"],
    ["payment.cancelled", "CANCELLED"],
  ])("acknowledges %s without granting a subscription", async (event, status) => {
    const response = await POST(makeRequest({ event, status }));
    expect(response.status).toBe(200);
    expect(await responseJson(response)).toMatchObject({ received: true, ignored: true });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("sends a valid payment to the atomic server-side activation RPC", async () => {
    rpcMock.mockResolvedValue({ data: [{ result: "activated" }], error: null });
    const response = await POST(makeRequest());
    expect(response.status).toBe(200);
    expect(await responseJson(response)).toMatchObject({ received: true, result: "activated" });
    expect(rpcMock).toHaveBeenCalledWith("subscription_apply_payment", {
      p_order_id: "LCUNITTEST1001",
      p_invoice_id: "inv_test_1001",
      p_amount: 5_000,
      p_total_amount: 5_000,
      p_environment: "sandbox",
    });
  });

  it("accepts duplicate valid deliveries as already processed via the idempotent RPC", async () => {
    rpcMock.mockResolvedValueOnce({ data: [{ result: "activated" }], error: null });
    rpcMock.mockResolvedValueOnce({ data: [{ result: "already_processed" }], error: null });
    const first = await POST(makeRequest());
    const duplicate = await POST(makeRequest());
    expect(first.status).toBe(200);
    expect(duplicate.status).toBe(200);
    expect(await responseJson(duplicate)).toMatchObject({ received: true, result: "already_processed" });
    expect(rpcMock).toHaveBeenCalledTimes(2);
  });

  it("rejects sandbox payments in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = await POST(makeRequest());
    expect(response.status).toBe(403);
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
