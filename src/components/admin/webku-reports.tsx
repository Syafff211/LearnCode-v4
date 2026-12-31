"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Report = { id: string; reason: string; details: string; status: string; created_at: string; webku_sites: { id: string; subdomain: string; title: string; status: string } | null };

export function WebkuReports() {
  const [reports, setReports] = React.useState<Report[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState("");
  const load = React.useCallback(async () => {
    const response = await fetch("/api/admin/webku/reports", { cache: "no-store" });
    const body = await response.json() as { reports?: Report[]; error?: { message?: string } };
    if (!response.ok) throw new Error(body.error?.message ?? "Laporan belum bisa dimuat.");
    setReports(body.reports ?? []);
  }, []);
  React.useEffect(() => { void Promise.resolve().then(load).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Gagal memuat laporan.")).finally(() => setLoading(false)); }, [load]);

  async function act(report: Report, action: "reviewed" | "dismissed" | "disable") {
    if (action === "disable" && !window.confirm(`Nonaktifkan DNS untuk ${report.webku_sites?.subdomain}.learncode.web.id?`)) return;
    setBusy(report.id);
    try {
      const response = await fetch("/api/admin/webku/reports", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reportId: report.id, action }) });
      const body = await response.json() as { error?: { message?: string }; warning?: string };
      if (!response.ok) throw new Error(body.error?.message ?? "Tindakan gagal.");
      if (body.warning) toast.warning(body.warning);
      else toast.success(action === "disable" ? "DNS situs dinonaktifkan." : "Laporan diperbarui.");
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Tindakan gagal."); }
    finally { setBusy(""); }
  }

  const openCount = reports.filter((report) => report.status === "open").length;
  return <div><p className="eyebrow">Moderasi</p><h1 className="display-section mt-2">Laporan WebKu</h1><p className="mt-2 max-w-2xl text-sm text-muted">Tinjau laporan publik. Menonaktifkan situs akan menghapus DNS terlebih dahulu, lalu melepaskan domain dari project Vercel jika token siswa masih tersedia.</p><div className="mt-5 rounded-[8px] border border-line bg-surface p-4"><p className="text-sm text-ink">{openCount} laporan terbuka · {reports.length} ditampilkan</p>{loading ? <p className="mt-4 text-sm text-muted">Memuat…</p> : reports.length === 0 ? <p className="mt-4 text-sm text-muted">Belum ada laporan WebKu.</p> : <ul className="mt-4 divide-y divide-line">{reports.map((report) => <li key={report.id} className="py-4 first:pt-0 last:pb-0"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="font-medium text-ink">{report.webku_sites?.subdomain ?? "Website dihapus"}.learncode.web.id <span className="ml-2 rounded border border-line px-1.5 py-0.5 text-[10px] uppercase text-muted">{report.status}</span></p><p className="mt-1 text-xs text-muted">{report.reason} · {new Date(report.created_at).toLocaleString("id-ID")}</p>{report.details ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{report.details}</p> : null}</div>{report.status === "open" ? <div className="flex shrink-0 flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => act(report, "reviewed")} disabled={Boolean(busy)}>Tandai ditinjau</Button><Button size="sm" variant="ghost" onClick={() => act(report, "dismissed")} disabled={Boolean(busy)}>Abaikan</Button>{report.webku_sites?.status === "published" ? <Button size="sm" variant="danger" onClick={() => act(report, "disable")} disabled={Boolean(busy)}>Nonaktifkan DNS</Button> : null}</div> : null}</div></li>)}</ul>}</div></div>;
}
