import Link from "next/link";
import { ArrowUpRight, CalendarClock, CircleCheck, CircleDashed, CircleX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SUBSCRIPTION_PLANS } from "@/lib/subscription/plans";

export type PaymentHistoryItem = {
  id: string;
  plan_key: "essential" | "advanced";
  duration_months: 1 | 3;
  invoice_id: string | null;
  order_id: string;
  amount: number;
  total_amount: number | null;
  status: string;
  environment: "production" | "sandbox";
  expires_at: string | null;
  paid_at: string | null;
  created_at: string;
};

function rupiah(value: number) { return `Rp${new Intl.NumberFormat("id-ID").format(value)}`; }
function statusLabel(status: string) {
  if (status === "paid") return { text: "Berhasil", icon: CircleCheck, style: "text-ok" };
  if (["expired", "cancelled", "failed"].includes(status)) return { text: status === "expired" ? "Kedaluwarsa" : status === "cancelled" ? "Dibatalkan" : "Gagal", icon: CircleX, style: "text-muted" };
  return { text: "Menunggu", icon: CircleDashed, style: "text-highlight" };
}

export function PaymentHistory({ planName, expiresAt, payments }: { planName: string; expiresAt: string | null; payments: PaymentHistoryItem[] }) {
  return <section aria-labelledby="subscription-heading" className="rounded-[8px] border border-line bg-surface">
    <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div><h2 id="subscription-heading" className="text-sm font-medium text-ink">Paket dan pembayaran</h2><p className="mt-1 text-xs text-muted">Paket saat ini: <strong className="text-ink">{planName}</strong>{expiresAt ? ` · berakhir ${new Date(expiresAt).toLocaleString("id-ID")}` : " · tanpa masa aktif berbayar"}</p></div>
      <Button asChild size="sm"><Link href="/upgrade">Lihat paket <ArrowUpRight /></Link></Button>
    </div>
    <div className="px-5 py-4">
      {payments.length ? <ul className="divide-y divide-line">{payments.map((payment) => {
        const status = statusLabel(payment.status);
        const StatusIcon = status.icon;
        const plan = SUBSCRIPTION_PLANS[payment.plan_key];
        return <li key={payment.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-medium text-ink">LearnCode {plan.name} · {payment.duration_months} bulan</p><span className={`inline-flex items-center gap-1 text-[10px] ${status.style}`}><StatusIcon className="size-3" />{status.text}</span>{payment.environment === "sandbox" ? <span className="rounded bg-highlight-soft px-1.5 py-0.5 text-[9px] font-semibold text-highlight">SANDBOX</span> : null}</div><p className="mt-1 break-all font-mono text-[10px] text-muted">Order {payment.order_id}{payment.invoice_id ? ` · Invoice ${payment.invoice_id}` : ""}</p><p className="mt-1 flex items-center gap-1 text-[10px] text-muted"><CalendarClock className="size-3" />{new Date(payment.created_at).toLocaleString("id-ID")}{payment.paid_at ? ` · dibayar ${new Date(payment.paid_at).toLocaleString("id-ID")}` : payment.expires_at ? ` · kedaluwarsa ${new Date(payment.expires_at).toLocaleString("id-ID")}` : ""}</p></div>
          <div className="shrink-0 sm:text-right"><p className="text-sm font-semibold text-ink">{rupiah(payment.total_amount ?? payment.amount)}</p>{payment.status === "pending" ? <Link href={`/upgrade/pay/${encodeURIComponent(payment.order_id)}`} className="mt-1 inline-block text-[10px] text-accent-text underline underline-offset-2">Lanjutkan pembayaran</Link> : null}</div>
        </li>;
      })}</ul> : <div className="py-4 text-center"><p className="text-sm text-muted">Belum ada riwayat pembayaran.</p><p className="mt-1 text-xs text-muted">Materi belajar dan sertifikat tetap gratis.</p></div>}
    </div>
  </section>;
}
