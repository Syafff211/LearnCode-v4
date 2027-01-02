import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { ApiError, handleRouteError, jsonOk } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getMahipayEnvironment, getMahipayWebhookSecret } from "@/lib/subscription/mahipay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const eventSchema = z.object({
  event: z.string(),
  invoice_id: z.string().min(1).max(128),
  order_id: z.string().min(1).max(64),
  amount: z.number().int().positive(),
  total_amount: z.number().int().positive(),
  status: z.string(),
  environment: z.enum(["production", "sandbox"]),
}).passthrough();

function verifySignature(rawBody: string, timestamp: string, supplied: string, secret: string) {
  const digest = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
  const expected = supplied.startsWith("sha256=") ? `sha256=${digest}` : digest;
  const actualBytes = Buffer.from(supplied, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export async function POST(request: Request) {
  try {
    const timestampHeader = request.headers.get("X-MahiPay-Timestamp") ?? "";
    const signature = request.headers.get("X-MahiPay-Signature") ?? "";
    if (!/^\d{10,13}$/.test(timestampHeader)) throw new ApiError(401, "invalid_webhook_timestamp", "Timestamp webhook tidak valid.");
    const timestampSeconds = Number(timestampHeader.length > 10 ? Number(timestampHeader) / 1000 : timestampHeader);
    if (!Number.isSafeInteger(Math.floor(timestampSeconds)) || Math.abs(Date.now() / 1000 - timestampSeconds) > 300) {
      throw new ApiError(401, "stale_webhook", "Timestamp webhook sudah kedaluwarsa.");
    }
    if (!/^(?:sha256=)?[a-fA-F0-9]{64}$/.test(signature)) throw new ApiError(401, "invalid_webhook_signature", "Signature webhook tidak valid.");
    const rawBody = await request.text();
    if (rawBody.length > 32_000) throw new ApiError(413, "webhook_too_large", "Payload webhook terlalu besar.");
    if (!verifySignature(rawBody, timestampHeader, signature, getMahipayWebhookSecret())) {
      throw new ApiError(401, "invalid_webhook_signature", "Signature webhook tidak valid.");
    }

    let json: unknown;
    try { json = JSON.parse(rawBody); } catch { throw new ApiError(400, "invalid_webhook_body", "Payload webhook bukan JSON yang valid."); }
    const parsed = eventSchema.safeParse(json);
    if (!parsed.success) throw new ApiError(400, "invalid_webhook_body", "Data event pembayaran tidak lengkap.");
    const event = parsed.data;
    if (event.event !== "payment.success" || event.status.toUpperCase() !== "PAID") {
      return jsonOk({ received: true, ignored: true });
    }
    if (process.env.NODE_ENV === "production" && event.environment === "sandbox") {
      throw new ApiError(403, "sandbox_payment_rejected", "Transaksi sandbox tidak dapat mengaktifkan paket di production.");
    }
    const expectedEnvironment = getMahipayEnvironment();
    if (event.environment !== expectedEnvironment) throw new ApiError(409, "payment_environment_mismatch", "Environment invoice tidak cocok dengan kunci MahiPay server.");

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("subscription_apply_payment", {
      p_order_id: event.order_id,
      p_invoice_id: event.invoice_id,
      p_amount: event.amount,
      p_total_amount: event.total_amount,
      p_environment: event.environment,
    });
    if (error) {
      console.error("[subscription] verified payment could not be applied", error.message);
      const code = error.message.includes("order_not_found") ? "order_not_found" : error.message.includes("mismatch") ? "payment_mismatch" : "payment_not_applicable";
      throw new ApiError(code === "order_not_found" ? 404 : 409, code, "Data pembayaran tidak cocok dengan pesanan LearnCode.");
    }
    return jsonOk({ received: true, result: Array.isArray(data) ? data[0]?.result : (data as { result?: string } | null)?.result ?? "processed" });
  } catch (error) {
    return handleRouteError(error);
  }
}
