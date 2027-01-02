"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock3, ExternalLink, LoaderCircle, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SUBSCRIPTION_PLANS } from "@/lib/subscription/plans";

type PaymentOrder = {
  id: string;
  plan_key: "essential" | "advanced";
  duration_months: 1 | 3;
  invoice_id: string | null;
  order_id: string;
  amount: number;
  total_amount: number | null;
  status: string;
  environment: "production" | "sandbox";
  qr_image_url: string | null;
  checkout_url: string | null;
  expires_at: string | null;
  paid_at: string | null;
  created_at: string;
};

type OrderResponse = { order: PaymentOrder; providerStatus: string; awaitingWebhook: boolean };
function rupiah(value: number) { return `Rp${new Intl.NumberFormat("id-ID").format(value)}`; }

export function PaymentWorkspace({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [result, setResult] = React.useState<OrderResponse | null>(null);
  const [error, setError] = React.useState("");
  const [secondsLeft, setSecondsLeft] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [cancelling, setCancelling] = React.useState(false);
  const [cancelMessage, setCancelMessage] = React.useState("");
  const pollingRef = React.useRef(false);
  const paidHandledRef = React.useRef(false);

  const loadOrder = React.useCallback(async () => {
    if (pollingRef.current) return;
    pollingRef.current = true;
    try {
      const response = await fetch(`/api/subscriptions/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" });
      const payload = await response.json().catch(() => null) as OrderResponse | { error?: { message?: string } } | null;
      if (!response.ok || !payload || !("order" in payload)) throw new Error(payload && "error" in payload ? payload.error?.message ?? "Status pembayaran belum dapat dimuat." : "Status pembayaran belum dapat dimuat.");
      setResult(payload);
      setError("");
      if (payload.order.expires_at) setSecondsLeft(Math.max(0, Math.floor((Date.parse(payload.order.expires_at) - Date.now()) / 1000)));
      if (payload.order.status === "paid" && !paidHandledRef.current) {
        paidHandledRef.current = true;
        router.refresh();
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Koneksi status pembayaran gagal.");
    } finally {
      setLoading(false);
      pollingRef.current = false;
    }
  }, [orderId, router]);

  React.useEffect(() => {
    const initial = window.setTimeout(() => void loadOrder(), 0);
    const timer = window.setInterval(() => void loadOrder(), 5000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [loadOrder]);

  React.useEffect(() => {
    if (!result?.order.expires_at || result.order.status !== "pending") return;
    const timer = window.setInterval(() => setSecondsLeft(Math.max(0, Math.floor((Date.parse(result.order.expires_at!) - Date.now()) / 1000))), 1000);
    return () => window.clearInterval(timer);
  }, [result?.order.expires_at, result?.order.status]);

  async function cancelOrder() {
    setCancelling(true);
    setCancelMessage("");
    try {
      const response = await fetch(`/api/subscriptions/orders/${encodeURIComponent(orderId)}`, { method: "POST" });
      const payload = await response.json().catch(() => null) as { cancelled?: boolean; message?: string; error?: { message?: string } } | null;
      if (!response.ok) throw new Error(payload?.error?.message ?? "Invoice belum dapat dibatalkan.");
      setCancelMessage(payload?.message ?? (payload?.cancelled ? "Invoice berhasil dibatalkan." : "Status invoice diperbarui."));
      await loadOrder();
    } catch (requestError) {
      setCancelMessage(requestError instanceof Error ? requestError.message : "Invoice belum dapat dibatalkan.");
    } finally {
      setCancelling(false);
    }
  }

  const order = result?.order;
  const plan = order ? SUBSCRIPTION_PLANS[order.plan_key] : null;
  const closed = order && ["paid", "expired", "cancelled", "failed"].includes(order.status);
  const minutes = secondsLeft === null ? "--" : String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const seconds = secondsLeft === null ? "--" : String(secondsLeft % 60).padStart(2, "0");

  return (
    <main className="min-h-dvh bg-canvas px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center justify-between gap-4"><div><p className="eyebrow">Checkout LearnCode</p><h1 className="mt-1 text-xl font-semibold text-ink">Pembayaran {plan?.name ?? "paket"}</h1></div><Button asChild variant="ghost" size="sm"><Link href="/upgrade">Kembali ke paket</Link></Button></header>
        {loading && !order ? <div role="status" className="mt-8 flex items-center justify-center gap-2 rounded-xl border border-line bg-surface p-10 text-sm text-muted"><LoaderCircle className="size-4 animate-spin" />Memuat invoice…</div> : null}
        {error && !order ? <div role="alert" className="mt-8 rounded-xl border border-danger/30 bg-danger-soft p-5 text-sm text-danger">{error}<Button className="mt-3" size="sm" variant="secondary" onClick={() => void loadOrder()}>Coba lagi</Button></div> : null}
        {order ? <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_19rem]">
          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            {order.status === "paid" ? <div role="status" className="mb-5 flex items-center gap-3 rounded-lg border border-ok/30 bg-ok-soft p-3 text-sm text-ok"><CheckCircle2 className="size-5 shrink-0" />Pembayaran terverifikasi. Paket {plan?.name} sudah aktif.</div> : null}
            {order.status === "expired" || order.status === "cancelled" || order.status === "failed" ? <div role="status" className="mb-5 flex items-center gap-3 rounded-lg border border-highlight/30 bg-highlight-soft p-3 text-sm text-ink"><XCircle className="size-5 shrink-0" />Invoice {order.status === "expired" ? "kedaluwarsa" : order.status === "cancelled" ? "dibatalkan" : "gagal dibuat"}. Buat invoice baru dari halaman paket.</div> : null}
            {result?.awaitingWebhook ? <div role="status" className="mb-5 flex items-center gap-3 rounded-lg border border-highlight/30 bg-highlight-soft p-3 text-sm text-ink"><LoaderCircle className="size-5 shrink-0 animate-spin" />Pembayaran terdeteksi. Menunggu webhook MahiPay tervalidasi sebelum mengaktifkan paket.</div> : null}
            {error ? <p role="status" className="mb-3 flex items-center gap-2 text-xs text-highlight"><AlertTriangle className="size-4" />{error} Status akan dicoba kembali otomatis.</p> : null}
            {cancelMessage ? <p role="status" className="mb-3 text-xs text-muted">{cancelMessage}</p> : null}
            {order.status === "pending" ? <>
              <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold text-ink">Pindai QRIS</h2>{order.environment === "sandbox" ? <span className="rounded bg-highlight-soft px-2 py-1 text-[10px] font-semibold text-highlight">SANDBOX</span> : null}</div>
              {order.qr_image_url ? <div className="mx-auto mt-4 flex max-w-xs justify-center rounded-lg border border-line bg-white p-3"><Image src={order.qr_image_url} alt="QRIS invoice LearnCode" width={280} height={280} unoptimized className="aspect-square w-full max-w-[280px] object-contain" /></div> : order.checkout_url ? <Button asChild className="mt-4 w-full"><a href={order.checkout_url} target="_blank" rel="noreferrer">Buka halaman pembayaran <ExternalLink /></a></Button> : <p className="mt-4 rounded border border-highlight/30 bg-highlight-soft p-3 text-xs text-ink">QRIS belum tersedia dari MahiPay. Hubungi bantuan dengan order ID di bawah.</p>}
              <p className="mt-4 text-center text-xs text-muted">Waktu tersisa</p><p className="mt-1 text-center font-mono text-2xl font-semibold tabular-nums text-ink">{minutes}:{seconds}</p>
              <p className="mt-3 text-center text-xs leading-relaxed text-muted">Halaman ini memeriksa status ke server setiap 5 detik. Jangan tutup sebelum pembayaran tercatat.</p>
            </> : null}
            <dl className="mt-6 space-y-2 border-t border-line pt-4 text-xs">
              <div className="flex justify-between gap-3"><dt className="text-muted">Paket</dt><dd className="font-medium text-ink">LearnCode {plan?.name} · {order.duration_months} bulan</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Harga paket</dt><dd className="text-ink">{rupiah(order.amount)}</dd></div>
              <div className="flex justify-between gap-3 border-t border-line pt-2"><dt className="font-semibold text-ink">Total bayar QRIS</dt><dd className="text-base font-semibold text-accent-text">{order.total_amount === null ? "—" : rupiah(order.total_amount)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Order ID</dt><dd className="max-w-[65%] break-all font-mono text-[10px] text-muted">{order.order_id}</dd></div>
              {order.expires_at ? <div className="flex justify-between gap-3"><dt className="text-muted">Invoice berlaku sampai</dt><dd className="text-ink">{new Date(order.expires_at).toLocaleString("id-ID")}</dd></div> : null}
            </dl>
            {order.status === "pending" ? <Button type="button" variant="secondary" className="mt-5 w-full" onClick={() => void cancelOrder()} disabled={cancelling || Boolean(closed)}>{cancelling ? <LoaderCircle className="animate-spin" /> : <XCircle />}Batalkan invoice</Button> : null}
            {order.status === "paid" ? <Button asChild className="mt-5 w-full"><Link href="/settings">Lihat status paket di Pengaturan</Link></Button> : null}
          </section>
          <aside className="h-fit rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold text-ink">Status invoice</h2>
            <p className="mt-2 flex items-center gap-2 text-xs text-muted"><Clock3 className="size-4" />{result?.providerStatus ?? "Memeriksa…"}</p>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">Paket hanya aktif setelah webhook pembayaran MahiPay berhasil diverifikasi oleh server LearnCode. Menutup tab tidak membatalkan pembayaran.</p>
            <Link href="/upgrade/help" className="mt-4 inline-block text-xs text-accent-text underline underline-offset-2">Butuh bantuan?</Link>
          </aside>
        </div> : null}
      </div>
    </main>
  );
}
