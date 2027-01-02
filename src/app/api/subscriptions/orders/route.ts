import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { z } from "zod";

import { ApiError, handleRouteError, jsonOk, readJson, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createMahiInvoice, getMahipayEnvironment } from "@/lib/subscription/mahipay";
import { getPlanPrice, isPaidPlanKey, isSubscriptionDuration } from "@/lib/subscription/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const createSchema = z.object({ plan: z.enum(["essential", "advanced"]), durationMonths: z.union([z.literal(1), z.literal(3)]) }).strict();

export async function POST(request: Request) {
  let orderId: string | null = null;
  let admin: ReturnType<typeof createSupabaseAdminClient> | null = null;
  try {
    const { user } = await requireApiSession();
    admin = createSupabaseAdminClient();
    const input = createSchema.parse(await readJson(request));
    if (!isPaidPlanKey(input.plan) || !isSubscriptionDuration(input.durationMonths)) throw new ApiError(422, "invalid_plan", "Paket atau durasi tidak valid.");
    const amount = getPlanPrice(input.plan, input.durationMonths);
    const environment = getMahipayEnvironment();
    orderId = `LC${randomUUID().replaceAll("-", "").toUpperCase()}`;
    const { error: insertError } = await admin.from("subscription_orders").insert({
      user_id: user.id,
      plan_key: input.plan,
      duration_months: input.durationMonths,
      order_id: orderId,
      amount,
      status: "creating",
      environment,
    });
    if (insertError) throw new ApiError(503, "order_create_failed", "Pesanan pembayaran belum bisa dibuat.");

    const invoice = await createMahiInvoice({
      amount,
      orderId,
      description: `LearnCode ${input.plan === "essential" ? "Essential" : "Advanced"} ${input.durationMonths} bulan`,
      idempotencyKey: orderId,
    });
    const invoiceEnvironment = invoice.environment;
    if (!invoice.id || invoice.order_id !== orderId || invoice.amount !== amount || !Number.isSafeInteger(invoice.total_amount) || invoice.total_amount < amount || invoiceEnvironment !== environment || invoice.status.toUpperCase() !== "PENDING" || !Number.isFinite(Date.parse(invoice.expires_at))) {
      throw new ApiError(502, "invoice_mismatch", "Data invoice MahiPay tidak cocok dengan pesanan LearnCode.");
    }
    let qrImageUrl = typeof invoice.qr_image_url === "string" && invoice.qr_image_url.startsWith("data:image/") ? invoice.qr_image_url : null;
    if (!qrImageUrl && invoice.qris_string) qrImageUrl = await QRCode.toDataURL(invoice.qris_string, { errorCorrectionLevel: "M", margin: 2, width: 320 });
    if (!qrImageUrl && typeof invoice.qr_svg === "string" && invoice.qr_svg.includes("<svg") && !/<script|foreignObject|on\w+\s*=|javascript:/i.test(invoice.qr_svg)) {
      qrImageUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(invoice.qr_svg)}`;
    }
    const { error: updateError } = await admin.from("subscription_orders").update({
      invoice_id: invoice.id,
      total_amount: invoice.total_amount,
      status: "pending",
      qr_svg: typeof invoice.qr_svg === "string" ? invoice.qr_svg : null,
      qr_image_url: qrImageUrl,
      checkout_url: typeof invoice.checkout_url === "string" ? invoice.checkout_url : null,
      expires_at: invoice.expires_at,
    }).eq("order_id", orderId).eq("user_id", user.id);
    if (updateError) throw new ApiError(503, "order_save_failed", "Invoice dibuat tetapi datanya belum tersimpan. Hubungi bantuan sebelum mencoba pembayaran ulang.");

    return jsonOk({ orderId, amount, totalAmount: invoice.total_amount, expiresAt: invoice.expires_at, plan: input.plan, next: `/upgrade/pay/${encodeURIComponent(orderId)}` }, { status: 201 });
  } catch (error) {
    if (orderId && admin) await admin.from("subscription_orders").update({ status: "failed" }).eq("order_id", orderId).eq("status", "creating");
    return handleRouteError(error);
  }
}
