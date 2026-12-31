"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function WebkuReportForm({ siteId, subdomain }: { siteId: string; subdomain: string }) {
  const [reason, setReason] = React.useState("spam");
  const [details, setDetails] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/webku/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ siteId, reason, details }) });
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Laporan belum bisa dikirim.");
      setSent(true);
    } catch (reasonError) { setError(reasonError instanceof Error ? reasonError.message : "Laporan belum bisa dikirim."); }
    finally { setBusy(false); }
  }
  return <main className="container-lc max-w-2xl py-12 sm:py-20"><p className="eyebrow">LearnCode · Keamanan</p><h1 className="display-section mt-3">Laporkan website</h1><p className="mt-3 text-sm leading-relaxed text-muted">Gunakan formulir ini untuk melaporkan penyalahgunaan pada <span className="font-medium text-ink">{subdomain}.learncode.web.id</span>. Tim kami meninjau laporan dan dapat menonaktifkan DNS jika diperlukan.</p>{sent ? <div role="status" className="mt-6 rounded-[8px] border border-ok/30 bg-ok/5 p-5"><h2 className="font-semibold text-ink">Laporan diterima</h2><p className="mt-1 text-sm text-muted">Terima kasih sudah membantu menjaga komunitas LearnCode.</p></div> : <form onSubmit={submit} className="mt-6 space-y-4 rounded-[8px] border border-line bg-surface p-5"><label className="block text-sm font-medium text-ink" htmlFor="report-reason">Alasan laporan<select id="report-reason" value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1.5 w-full rounded-[5px] border border-line bg-canvas px-3 py-2 text-sm"><option value="spam">Spam atau penipuan</option><option value="malware">Malware atau phishing</option><option value="harassment">Pelecehan atau konten berbahaya</option><option value="copyright">Pelanggaran hak cipta</option><option value="other">Lainnya</option></select></label><label className="block text-sm font-medium text-ink" htmlFor="report-details">Detail tambahan (opsional)<textarea id="report-details" value={details} onChange={(event) => setDetails(event.target.value)} maxLength={1000} rows={5} className="mt-1.5 w-full resize-y rounded-[5px] border border-line bg-canvas px-3 py-2 text-sm" placeholder="Jelaskan apa yang terjadi dan bagian yang perlu ditinjau." /></label>{error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}<div className="flex items-center justify-between gap-3"><Link href="/" className="text-sm text-muted underline underline-offset-2">Kembali</Link><Button type="submit" disabled={busy}>{busy ? "Mengirim…" : "Kirim laporan"}</Button></div><p className="text-xs leading-relaxed text-muted">Laporan dapat dikirim tanpa masuk ke akun. Jangan sertakan kata sandi atau data sensitif.</p></form>}</main>;
}
