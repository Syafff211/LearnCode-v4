import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";

export function SubscriptionPolicyPage({ title, intro, sections }: { title: string; intro: string; sections: { heading: string; body: string }[] }) {
  return <main className="container-lc max-w-3xl py-8 sm:py-12">
    <Button asChild size="sm" variant="ghost"><Link href="/upgrade"><ArrowLeft />Kembali ke paket</Link></Button>
    <p className="eyebrow mt-7">LearnCode · Langganan</p><h1 className="display-section mt-2">{title}</h1><p className="mt-3 text-sm leading-relaxed text-muted">{intro}</p>
    <div className="mt-7 space-y-5 rounded-xl border border-line bg-surface p-5 sm:p-7">{sections.map((section) => <section key={section.heading}><h2 className="text-sm font-semibold text-ink">{section.heading}</h2><p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{section.body}</p></section>)}</div>
    <p className="mt-5 text-xs leading-relaxed text-muted">Versi informasi berlaku pada saat transaksi. Simpan invoice dan Order ID sebagai referensi bila meminta bantuan.</p>
  </main>;
}
