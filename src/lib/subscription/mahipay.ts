import "server-only";

import { ApiError } from "@/lib/api";

const MAHIPAY_API = "https://pay.mahireal.cloud/api/v1";
export type PaymentEnvironment = "production" | "sandbox";
export type MahiInvoice = {
  id: string;
  order_id: string;
  amount: number;
  total_amount: number;
  qris_string?: string;
  qr_svg?: string;
  qr_image_url?: string;
  checkout_url?: string;
  expires_at: string;
  status: string;
  environment: PaymentEnvironment;
};

function getApiKey() {
  const key = process.env.MAHIPAY_API_KEY?.trim();
  if (!key || (!key.startsWith("pg_test_") && !key.startsWith("pg_live_"))) {
    throw new ApiError(503, "payment_not_configured", "Pembayaran belum dikonfigurasi. Administrator perlu mengatur MAHIPAY_API_KEY di environment server.");
  }
  if (process.env.NODE_ENV === "production" && key.startsWith("pg_test_")) {
    throw new ApiError(503, "sandbox_disabled", "Kunci MahiPay sandbox tidak dapat digunakan di production.");
  }
  return key;
}

export function getMahipayEnvironment(): PaymentEnvironment {
  return getApiKey().startsWith("pg_test_") ? "sandbox" : "production";
}

export function getMahipayWebhookSecret() {
  const secret = process.env.MAHIPAY_WEBHOOK_SECRET?.trim();
  if (!secret) throw new ApiError(503, "webhook_not_configured", "MAHIPAY_WEBHOOK_SECRET belum diatur di environment server.");
  return secret;
}

async function requestMahi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = getApiKey();
  let response: Response;
  try {
    response = await fetch(`${MAHIPAY_API}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        "X-API-KEY": key,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch (error) {
    console.error("[mahipay] network request failed", error instanceof Error ? error.message : error);
    throw new ApiError(502, "payment_provider_unavailable", "MahiPay belum bisa dijangkau. Coba lagi beberapa saat.");
  }
  const payload = await response.json().catch(() => null) as { success?: boolean; message?: string; error?: string; data?: T } | null;
  if (!response.ok || payload?.success === false) {
    console.error("[mahipay] provider rejected request", response.status, payload?.message ?? payload?.error ?? "unknown");
    throw new ApiError(502, "payment_provider_error", "MahiPay menolak permintaan pembayaran. Periksa konfigurasi merchant atau coba lagi.");
  }
  return (payload?.data ?? payload) as T;
}

export async function createMahiInvoice(input: {
  amount: number;
  orderId: string;
  description: string;
  idempotencyKey: string;
}): Promise<MahiInvoice> {
  const result = await requestMahi<MahiInvoice>("/invoices", {
    method: "POST",
    headers: { "Idempotency-Key": input.idempotencyKey },
    body: JSON.stringify({
      amount: input.amount,
      order_id: input.orderId,
      description: input.description,
      fee_bearer: "merchant",
      expiry_minutes: 15,
    }),
  });
  return result;
}

export async function getMahiInvoiceStatus(invoiceId: string): Promise<{ status: string; environment?: PaymentEnvironment }> {
  return requestMahi<{ status: string; environment?: PaymentEnvironment }>(`/invoices/${encodeURIComponent(invoiceId)}/status`);
}

export async function cancelMahiInvoice(invoiceId: string): Promise<{ status: string }> {
  return requestMahi<{ status: string }>(`/invoices/${encodeURIComponent(invoiceId)}/cancel`, { method: "POST", body: JSON.stringify({}) });
}
