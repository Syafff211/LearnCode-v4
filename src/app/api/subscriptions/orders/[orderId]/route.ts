import { ApiError, handleRouteError, jsonOk, requireApiSession } from "@/lib/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { cancelMahiInvoice, getMahipayEnvironment, getMahiInvoiceStatus } from "@/lib/subscription/mahipay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getOwnedOrder(orderId: string, userId: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("subscription_orders")
    .select("id,plan_key,duration_months,invoice_id,order_id,amount,total_amount,status,environment,qr_image_url,checkout_url,expires_at,paid_at,created_at")
    .eq("order_id", orderId).eq("user_id", userId).maybeSingle();
  if (error) throw new ApiError(503, "order_lookup_failed", "Status pembayaran belum dapat dimuat.");
  if (!data) throw new ApiError(404, "order_not_found", "Pesanan pembayaran tidak ditemukan.");
  return { admin, order: data };
}

export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { orderId } = await params;
    const { admin, order } = await getOwnedOrder(orderId, user.id);
    let providerStatus = order.status.toUpperCase();
    if (order.status === "pending" && order.invoice_id) {
      try {
        const environment = getMahipayEnvironment();
        if (environment !== order.environment) throw new Error("MahiPay key environment changed since this invoice was created.");
        const remote = await getMahiInvoiceStatus(order.invoice_id);
        providerStatus = remote.status.toUpperCase();
        if (remote.environment && remote.environment !== order.environment) throw new Error("Invoice status environment mismatch.");
        if (providerStatus === "EXPIRED" || providerStatus === "CANCELLED") {
          const localStatus = providerStatus === "EXPIRED" ? "expired" : "cancelled";
          await admin.from("subscription_orders").update({ status: localStatus }).eq("order_id", order.order_id).eq("user_id", user.id).eq("status", "pending");
        }
      } catch (error) {
        console.error("[subscription] invoice status poll failed", error instanceof Error ? error.message : error);
        providerStatus = "UNAVAILABLE";
      }
    }
    const { order: latest } = await getOwnedOrder(orderId, user.id);
    return jsonOk({ order: latest, providerStatus, awaitingWebhook: providerStatus === "PAID" && latest.status !== "paid" });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  try {
    const { user } = await requireApiSession();
    const { orderId } = await params;
    const { admin, order } = await getOwnedOrder(orderId, user.id);
    if (order.status !== "pending" || !order.invoice_id) throw new ApiError(409, "order_not_cancellable", "Pesanan ini tidak lagi menunggu pembayaran.");
    if (getMahipayEnvironment() !== order.environment) throw new ApiError(409, "payment_environment_changed", "Environment MahiPay berubah. Invoice ini tidak dapat dibatalkan dari konfigurasi yang berbeda.");
    const result = await cancelMahiInvoice(order.invoice_id);
    let status = result.status.toUpperCase();
    if (status !== "CANCELLED") status = (await getMahiInvoiceStatus(order.invoice_id)).status.toUpperCase();
    if (status === "CANCELLED" || status === "EXPIRED") {
      await admin.from("subscription_orders").update({ status: status === "CANCELLED" ? "cancelled" : "expired" }).eq("order_id", order.order_id).eq("user_id", user.id).eq("status", "pending");
    } else if (status === "PAID") {
      return jsonOk({ cancelled: false, providerStatus: status, message: "Pembayaran sudah tercatat. Paket akan aktif setelah webhook pembayaran tervalidasi." });
    } else {
      throw new ApiError(409, "cancel_not_confirmed", "MahiPay belum mengonfirmasi pembatalan invoice.");
    }
    return jsonOk({ cancelled: true, providerStatus: status });
  } catch (error) {
    return handleRouteError(error);
  }
}
