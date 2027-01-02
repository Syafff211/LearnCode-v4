"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Award, Check, Crown, FileClock, Globe2, LoaderCircle, Palette, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getPlanPrice, SUBSCRIPTION_PLANS, type PaidPlanKey, type SubscriptionDuration, type SubscriptionPlanKey } from "@/lib/subscription/plans";

function rupiah(value: number) {
  return `Rp${new Intl.NumberFormat("id-ID").format(value)}`;
}

function benefitsFor(planKey: SubscriptionPlanKey, reviewAvailable: boolean) {
  const plan = SUBSCRIPTION_PLANS[planKey];
  const benefits = [
    { icon: Globe2, text: `${plan.webSlots} slot website WebKu` },
    { icon: Sparkles, text: `${plan.dailyAiQuota} kuota AI per hari` },
    { icon: FileClock, text: `${plan.versionLimit} versi riwayat per website` },
  ];
  if (planKey === "free") {
    benefits.push({ icon: Globe2, text: "Watermark kecil “Dibuat di LearnCode” pada website WebKu" });
  } else {
    benefits.push({ icon: Globe2, text: "Dapat mematikan watermark LearnCode saat publish WebKu" });
    benefits.push({ icon: Globe2, text: "Unduh ZIP berisi index.html, styles.css, dan script.js" });
    benefits.push({ icon: Globe2, text: "Unduh QR code PNG untuk website Online" });
    benefits.push({ icon: FileClock, text: planKey === "essential" ? "5 template WebKu responsif tanpa gambar pihak ketiga" : "Semua template WebKu responsif yang tersedia" });
  }
  if (plan.badge) benefits.push({ icon: Crown, text: `Badge ${plan.badge}` });
  if (plan.webkuVisitorStats) benefits.push({ icon: Activity, text: "Statistik pageview 30 hari untuk project WebKu HTML dan Next.js App Router" });
  if (planKey === "advanced") benefits.push({ icon: Palette, text: "Tema eksklusif Starlight untuk profil dan sertifikat" });
  if (planKey === "advanced" && reviewAvailable) benefits.push({ icon: Sparkles, text: "Review kode AI: bug, tampilan HP, dan aksesibilitas; perubahan menunggu persetujuan Terapkan" });
  benefits.push({ icon: Award, text: "Semua materi kursus dan sertifikat tetap gratis" });
  return benefits;
}

export function UpgradeWorkspace({
  currentPlan,
  currentPlanName,
  expiresAt,
  reviewAvailable,
}: {
  currentPlan: SubscriptionPlanKey;
  currentPlanName: string;
  expiresAt: string | null;
  reviewAvailable: boolean;
}) {
  const router = useRouter();
  const [selectedPlan, setSelectedPlan] = React.useState<SubscriptionPlanKey>(currentPlan);
  const [duration, setDuration] = React.useState<SubscriptionDuration>(1);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const activePlan = SUBSCRIPTION_PLANS[selectedPlan];
  const price = selectedPlan === "free" ? 0 : getPlanPrice(selectedPlan as PaidPlanKey, duration);

  async function continueCheckout() {
    if (selectedPlan === "free") {
      router.push("/dashboard");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/subscriptions/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: selectedPlan, durationMonths: duration }),
      });
      const payload = await response.json().catch(() => null) as { next?: string; error?: { message?: string } } | null;
      if (!response.ok || !payload?.next) throw new Error(payload?.error?.message ?? "Invoice pembayaran belum dapat dibuat.");
      router.push(payload.next);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Checkout belum berhasil.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-dvh bg-canvas pb-28 md:pb-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_top,_var(--lc-accent-soft),_transparent_72%)]" />
      <div className="relative mx-auto max-w-6xl px-4 py-5 sm:px-6 md:py-10">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Paket LearnCode</p>
            <p className="mt-1 text-xs text-muted">Paket aktif: <strong className="text-ink">{currentPlanName}</strong>{expiresAt ? ` · berlaku sampai ${new Date(expiresAt).toLocaleDateString("id-ID")}` : ""}</p>
          </div>
          <Button asChild variant="ghost" size="icon-sm" aria-label="Tutup halaman paket" title="Kembali ke Dashboard"><Link href="/dashboard"><X /></Link></Button>
        </header>

        <section className="mt-5 rounded-2xl border border-line bg-surface/80 p-4 shadow-sm backdrop-blur sm:p-6 md:mt-8">
          <p className="text-xs font-medium uppercase tracking-[0.13em] text-accent-text">Belajar tanpa batas yang menghambat</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">LearnCode <span className="text-accent-text">{activePlan.name}</span></h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">Lebih banyak slot WebKu, kuota AI harian, dan riwayat versi—materi belajar dan sertifikat tetap gratis untuk semua.</p>
        </section>

        <section className="mt-6" aria-labelledby="choose-plan-heading">
          <h2 id="choose-plan-heading" className="text-sm font-semibold text-ink">Pilih paket</h2>
          <div className="mt-3 grid grid-cols-3 gap-2 md:hidden" role="tablist" aria-label="Pilihan paket">
            {(Object.keys(SUBSCRIPTION_PLANS) as SubscriptionPlanKey[]).map((key) => (
              <button key={key} type="button" role="tab" aria-selected={selectedPlan === key} onClick={() => setSelectedPlan(key)} className={`min-h-11 rounded-lg border px-2 text-xs font-semibold transition-colors ${selectedPlan === key ? "border-accent bg-accent-soft text-accent-text" : "border-line bg-surface text-muted"}`}>
                {SUBSCRIPTION_PLANS[key].name}
              </button>
            ))}
          </div>

          <div className="mt-3 hidden gap-4 md:grid md:grid-cols-3">
            {(Object.keys(SUBSCRIPTION_PLANS) as SubscriptionPlanKey[]).map((key) => {
              const plan = SUBSCRIPTION_PLANS[key];
              const chosenPrice = key === "free" ? 0 : getPlanPrice(key as PaidPlanKey, duration);
              return <button key={key} type="button" aria-pressed={selectedPlan === key} onClick={() => setSelectedPlan(key)} className={`flex h-full flex-col rounded-xl border p-5 text-left transition-colors ${selectedPlan === key ? "border-accent ring-2 ring-accent/20 bg-accent-soft/40" : "border-line bg-surface hover:border-line-strong"}`}>
                <span className="flex items-center justify-between gap-2"><span className="text-base font-semibold text-ink">{plan.name}</span>{plan.badge ? <span className="rounded-full bg-accent-soft px-2 py-1 text-[10px] font-semibold text-accent-text">{plan.badge}</span> : null}</span>
                <span className="mt-3 text-xl font-semibold text-ink">{rupiah(chosenPrice)}<span className="ml-1 text-xs font-normal text-muted">{chosenPrice ? `/${duration === 1 ? "bulan" : "3 bulan"}` : "selamanya"}</span></span>
                <span className="mt-1 text-xs text-muted">{duration === 3 && key !== "free" ? `${rupiah(plan.monthlyPrice)} per bulan, ditagih sekaligus` : "Paket berbayar dapat diperpanjang kapan saja"}</span>
                <ul className="mt-4 space-y-2 border-t border-line pt-4">
                  {benefitsFor(key, reviewAvailable).map(({ icon: Icon, text }) => <li key={text} className="flex items-start gap-2 text-xs leading-relaxed text-ink-soft"><Icon className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden="true" /><span>{text}</span></li>)}
                </ul>
              </button>;
            })}
          </div>

          <div className="mt-4 rounded-xl border border-line bg-surface p-4 md:hidden">
            <div className="flex items-start justify-between gap-3">
              <div><h3 className="text-base font-semibold text-ink">{activePlan.name}</h3><p className="mt-1 text-xs text-muted">{selectedPlan === "free" ? "Paket gratis untuk mulai belajar." : "Pilih lama berlangganan di bawah."}</p></div>
              {activePlan.badge ? <span className="rounded-full bg-accent-soft px-2 py-1 text-[10px] font-semibold text-accent-text">{activePlan.badge}</span> : null}
            </div>
            <p className="mt-4 text-2xl font-semibold text-ink">{rupiah(price)}<span className="ml-1 text-sm font-normal text-muted">{price ? `/${duration === 1 ? "bulan" : "3 bulan"}` : "selamanya"}</span></p>
            {duration === 3 && selectedPlan !== "free" ? <p className="mt-1 text-[11px] text-muted">Setara {rupiah(activePlan.monthlyPrice)} per bulan; pembayaran sekaligus.</p> : null}
            <ul className="mt-4 space-y-3 border-t border-line pt-4">
              {benefitsFor(selectedPlan, reviewAvailable).map(({ icon: Icon, text }) => <li key={text} className="flex items-start gap-3 text-xs leading-relaxed text-ink-soft"><Icon className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden="true" /><span>{text}</span></li>)}
            </ul>
          </div>
        </section>

        <section className="mt-6" aria-label="Durasi paket">
          <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold text-ink">Durasi</h2><span className="text-[10px] text-muted">Paket aktif akan ditambah masa berlakunya.</span></div>
          <div className="mt-2 inline-flex rounded-lg border border-line bg-surface p-1" role="group" aria-label="Pilih durasi">
            <button type="button" aria-pressed={duration === 1} onClick={() => setDuration(1)} className={`rounded-md px-4 py-2 text-xs font-medium ${duration === 1 ? "lc-primary-button bg-accent text-white" : "text-muted"}`}>1 bulan</button>
            <button type="button" aria-pressed={duration === 3} onClick={() => setDuration(3)} className={`rounded-md px-4 py-2 text-xs font-medium ${duration === 3 ? "lc-primary-button bg-accent text-white" : "text-muted"}`}>3 bulan</button>
          </div>
        </section>

        <nav aria-label="Informasi langganan" className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-muted">
          <Link className="underline underline-offset-2 hover:text-ink" href="/upgrade/terms">Syarat langganan</Link>
          <Link className="underline underline-offset-2 hover:text-ink" href="/upgrade/refunds">Kebijakan pengembalian dana</Link>
          <Link className="underline underline-offset-2 hover:text-ink" href="/upgrade/help">Bantuan pembayaran</Link>
        </nav>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:mx-auto md:max-w-6xl md:border-0 md:bg-transparent md:px-6 md:pb-0 md:pt-6 md:backdrop-blur-none">
        <div className="mx-auto max-w-6xl md:flex md:items-center md:justify-between md:gap-6">
          <div className="hidden text-xs text-muted md:block">Total pembayaran: <strong className="text-ink">{rupiah(price)}</strong>{price && duration === 3 ? " untuk 3 bulan" : price ? " untuk 1 bulan" : ""}</div>
          {error ? <p role="alert" className="mb-2 text-xs text-danger md:mb-0">{error}</p> : null}
          <Button onClick={() => void continueCheckout()} disabled={busy} className="w-full md:w-auto md:min-w-48">
            {busy ? <LoaderCircle className="animate-spin" /> : <Check />}
            {busy ? "Membuat invoice…" : selectedPlan === "free" ? "Lanjutkan dengan Gratis" : `Lanjutkan · ${rupiah(price)}`}
          </Button>
        </div>
      </div>
    </main>
  );
}
