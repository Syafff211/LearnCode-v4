"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, CircleHelp, ExternalLink, Globe2, Link2Off, LoaderCircle, Plus, Save, Trash2, Unplug } from "lucide-react";
import { toast } from "sonner";

import { CodeWorkspace } from "@/components/playground/code-workspace";
import { Button } from "@/components/ui/button";
import type { PlaygroundFiles } from "@/lib/playground";

type Site = {
  id: string; subdomain: string; title: string; files: PlaygroundFiles;
  status: "draft" | "deploying" | "published" | "disabled" | "error";
  deployment_url: string | null; last_error: string | null; published_at: string | null;
};
type Connection = { connected: boolean; username: string | null };
const defaults: PlaygroundFiles = {
  html: '<!doctype html>\n<html lang="id">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>WebKu</title>\n</head>\n<body>\n  <main>\n    <h1>Halo, WebKu!</h1>\n    <p>Website pertamaku dengan LearnCode.</p>\n  </main>\n</body>\n</html>',
  css: "body { font-family: system-ui, sans-serif; padding: 2rem; color: #1c3026; }\nmain { max-width: 48rem; margin: 3rem auto; }",
  js: 'console.log("WebKu siap!");',
};

async function readError(response: Response) {
  const body = await response.json().catch(() => ({})) as { error?: { message?: string } };
  return body.error?.message ?? "Permintaan belum berhasil. Coba lagi.";
}

function statusLabel(status: Site["status"]) {
  return { draft: "Draf", deploying: "Sedang deploy", published: "Online", disabled: "Dinonaktifkan", error: "Perlu dicoba lagi" }[status];
}

export function WebkuWorkspace({ initialStatus }: { initialStatus?: string }) {
  const [sites, setSites] = React.useState<Site[]>([]);
  const [connection, setConnection] = React.useState<Connection>({ connected: false, username: null });
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const selectedIdRef = React.useRef<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState("");
  const [subdomain, setSubdomain] = React.useState("");
  const [newSiteTitle, setNewSiteTitle] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [files, setFiles] = React.useState<PlaygroundFiles>(defaults);
  const [question, setQuestion] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  const [aiBusy, setAiBusy] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const site = sites.find((item) => item.id === selectedId) ?? null;

  const refresh = React.useCallback(async () => {
    const response = await fetch("/api/webku/sites", { cache: "no-store" });
    if (!response.ok) throw new Error(await readError(response));
    const data = await response.json() as { sites: Site[]; vercel: Connection };
    setSites(data.sites);
    setConnection(data.vercel);
    const selected = data.sites.find((item) => item.id === selectedIdRef.current) ?? data.sites[0] ?? null;
    if (selected?.id !== selectedIdRef.current) {
      selectedIdRef.current = selected?.id ?? null;
      setSelectedId(selected?.id ?? null);
      setFiles(selected?.files ?? defaults);
      setTitle(selected?.title ?? "");
      setDirty(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(refresh).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "WebKu belum dapat dimuat."))
      .finally(() => setLoading(false));
  }, [refresh]);

  function selectSite(item: Site) {
    selectedIdRef.current = item.id;
    setSelectedId(item.id);
    setFiles(item.files);
    setTitle(item.title);
    setDirty(false);
  }

  React.useEffect(() => {
    if (initialStatus === "connected") toast.success("Akun Vercel berhasil dihubungkan.");
    if (initialStatus === "error") toast.error("Koneksi Vercel belum berhasil. Periksa konfigurasi OAuth dan coba lagi.");
  }, [initialStatus]);

  async function createSite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    try {
      const response = await fetch("/api/webku/sites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subdomain, title: newSiteTitle || subdomain }) });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { site: Site };
      await refresh();
      selectSite(result.site);
      setSubdomain("");
      setNewSiteTitle("");
      toast.success("Website WebKu dibuat. Kodenya sudah tersimpan sebagai draf.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Website belum bisa dibuat."); }
    finally { setBusy(""); }
  }

  async function saveSite() {
    if (!site) return;
    setBusy("save");
    try {
      const response = await fetch(`/api/webku/sites/${site.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, files }) });
      if (!response.ok) throw new Error(await readError(response));
      setDirty(false);
      await refresh();
      toast.success("Draf WebKu tersimpan di akunmu.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Perubahan belum tersimpan."); }
    finally { setBusy(""); }
  }

  async function publishSite() {
    if (!site) return;
    setBusy("publish");
    try {
      if (dirty) {
        const saveResponse = await fetch(`/api/webku/sites/${site.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, files }) });
        if (!saveResponse.ok) throw new Error(await readError(saveResponse));
      }
      const response = await fetch(`/api/webku/sites/${site.id}/publish`, { method: "POST" });
      if (!response.ok) throw new Error(await readError(response));
      await refresh();
      toast.success("Website berhasil dipublikasikan ke Vercel.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Publikasi belum berhasil."); await refresh().catch(() => undefined); }
    finally { setBusy(""); }
  }

  async function unpublishSite() {
    if (!site || !window.confirm("Putus domain publik website ini? Draf dan kode tetap tersimpan.")) return;
    setBusy("unpublish");
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/publish`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      await refresh();
      toast.success("Domain dilepas dan DNS dinonaktifkan. Draf tetap tersimpan.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Website belum berhasil di-unpublish."); }
    finally { setBusy(""); }
  }

  async function deleteSite() {
    if (!site || !window.confirm(`Hapus ${site.subdomain}.learncode.web.id beserta drafnya? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusy("delete");
    try {
      const response = await fetch(`/api/webku/sites/${site.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      selectedIdRef.current = null;
      setSelectedId(null);
      await refresh();
      toast.success("Website dihapus.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Website belum bisa dihapus."); }
    finally { setBusy(""); }
  }

  async function askAi(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim()) return;
    setAiBusy(true);
    setAnswer("");
    try {
      const code = `HTML:\n${files.html}\n\nCSS:\n${files.css}\n\nJavaScript:\n${files.js}`.slice(0, 7900);
      const response = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "free_chat", message: `${question.trim()}\n\nKonteks: saya sedang mengerjakan website WebKu. Kode bisa terpotong jika panjang.`, code, codeLanguage: "html", language: "id" }) });
      if (!response.ok) throw new Error(await readError(response));
      if (!response.body) throw new Error("Respons AI kosong.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamError = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const line = frame.split("\n").find((part) => part.startsWith("data: "));
          if (!line) continue;
          const item = JSON.parse(line.slice(6)) as { type: string; text?: string; message?: string };
          if (item.type === "delta" && item.text) setAnswer((current) => current + item.text);
          if (item.type === "error") streamError = item.message ?? "AI Tutor belum dapat menjawab.";
        }
      }
      if (streamError) throw new Error(streamError);
      setQuestion("");
    } catch (error) { toast.error(error instanceof Error ? error.message : "AI Tutor belum tersedia."); }
    finally { setAiBusy(false); }
  }

  async function disconnectVercel() {
    if (!window.confirm("Putuskan akun Vercel? Semua situs harus di-unpublish lebih dulu.")) return;
    setBusy("disconnect");
    try {
      const response = await fetch("/api/webku/vercel", { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      await refresh();
      toast.success("Akun Vercel diputuskan.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Akun Vercel belum bisa diputuskan."); }
    finally { setBusy(""); }
  }

  return (
    <div className="container-lc py-8 sm:py-10">
      <header className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Tools · WebKu</p>
          <h1 className="display-section mt-2">Bikin webmu, bagikan ke dunia.</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">Tulis HTML, CSS, dan JavaScript. Simpan draf di akunmu, lalu publikasikan ke project Vercel milikmu sendiri.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {connection.connected ? <span className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-soft">Vercel terhubung{connection.username ? ` · @${connection.username}` : ""}</span> : <Button asChild size="sm"><a href="/api/webku/vercel/connect">Hubungkan Vercel <ArrowUpRight aria-hidden="true" /></a></Button>}
          {connection.connected ? <Button variant="ghost" size="sm" onClick={disconnectVercel} disabled={busy === "disconnect"}><Unplug aria-hidden="true" /> Putuskan</Button> : null}
        </div>
      </header>

      {connection.connected ? <p className="mt-4 flex items-start gap-2 rounded-[6px] border border-ok/30 bg-ok/5 px-3 py-2.5 text-xs leading-relaxed text-ink-soft"><Globe2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" /> Semua deployment dibuat di akun Vercel yang kamu hubungkan. LearnCode tidak menggunakan project atau akun Vercel LearnCode untuk meng-host kode siswa.</p> : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="space-y-4">
          <section className="rounded-[8px] border border-line bg-surface p-4">
            <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-ink">Website kamu</h2><span className="font-mono text-[10px] text-muted">{sites.length}/3</span></div>
            {loading ? <p className="mt-3 text-xs text-muted">Memuat website…</p> : <ul className="mt-3 space-y-2">{sites.map((item) => <li key={item.id}><button type="button" onClick={() => selectSite(item)} className={`w-full rounded-[6px] border px-3 py-2.5 text-left transition-colors ${item.id === selectedId ? "border-accent bg-accent-soft" : "border-line hover:bg-surface-2"}`}><span className="block truncate text-sm font-medium text-ink">{item.title}</span><span className="mt-0.5 block truncate font-mono text-[10px] text-muted">{item.subdomain}.learncode.web.id</span><span className={`mt-1.5 inline-flex items-center gap-1 text-[10px] ${item.status === "published" ? "text-ok" : item.status === "error" ? "text-danger" : "text-muted"}`}><span className="size-1.5 rounded-full bg-current" />{statusLabel(item.status)}</span></button></li>)}</ul>}
            {sites.length < 3 ? <form onSubmit={createSite} className="mt-4 space-y-2 border-t border-line pt-4"><label className="block text-xs font-medium text-ink" htmlFor="webku-subdomain">Buat website baru</label><div className="flex"><input id="webku-subdomain" value={subdomain} onChange={(event) => setSubdomain(event.target.value)} required minLength={3} maxLength={32} pattern="[a-zA-Z0-9-]+" placeholder="nama-kamu" className="min-w-0 flex-1 rounded-l-[5px] border border-line bg-canvas px-2.5 py-2 text-xs text-ink outline-none focus:border-accent"/><span className="flex items-center rounded-r-[5px] border border-l-0 border-line bg-surface-2 px-2 text-[9px] text-muted">.learncode.web.id</span></div><label className="sr-only" htmlFor="webku-title">Judul website</label><input id="webku-title" value={newSiteTitle} onChange={(event) => setNewSiteTitle(event.target.value)} maxLength={80} placeholder="Judul website (opsional)" className="w-full rounded-[5px] border border-line bg-canvas px-2.5 py-2 text-xs text-ink outline-none focus:border-accent"/><Button type="submit" size="sm" className="w-full" disabled={busy === "create"}><Plus aria-hidden="true" /> Buat website</Button><p className="text-[10px] leading-relaxed text-muted">Nama akan menjadi URL permanen. Hindari informasi pribadi.</p></form> : <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Batas 3 website per akun sudah tercapai.</p>}
          </section>
          <section className="rounded-[8px] border border-line bg-surface p-4"><p className="flex items-center gap-2 text-xs font-semibold text-ink"><CircleHelp className="size-4 text-accent-text" aria-hidden="true"/>Sebelum publish</p><ul className="mt-2 list-inside list-disc space-y-1.5 text-xs leading-relaxed text-muted"><li>Pastikan akun Vercel kamu terhubung.</li><li>Hanya file statis HTML/CSS/JS yang dipublikasikan.</li><li>Gunakan link laporkan penyalahgunaan jika dibutuhkan.</li></ul></section>
        </aside>

        <main className="min-w-0 space-y-5">
          {site ? <>
            <section className="flex flex-col gap-3 rounded-[8px] border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-[10px] font-mono uppercase tracking-widest text-muted">Alamat website</p><h2 className="mt-1 truncate text-base font-semibold text-ink">{site.subdomain}.learncode.web.id</h2>{site.last_error && site.status === "error" ? <p className="mt-1 text-xs text-danger">{site.last_error}</p> : null}</div><div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" onClick={saveSite} disabled={!dirty || Boolean(busy)}><Save aria-hidden="true" />{busy === "save" ? "Menyimpan…" : "Simpan draf"}</Button>{site.status === "published" ? <><Button size="sm" asChild><a href={`https://${site.subdomain}.learncode.web.id`} target="_blank" rel="noreferrer">Buka website <ExternalLink aria-hidden="true" /></a></Button><Button size="sm" variant="ghost" onClick={unpublishSite} disabled={Boolean(busy)}><Link2Off aria-hidden="true"/> Unpublish</Button></> : <Button size="sm" onClick={publishSite} disabled={!connection.connected || Boolean(busy)}>{busy === "publish" ? <><LoaderCircle className="animate-spin"/> Mempublikasikan…</> : <><ArrowUpRight aria-hidden="true"/> Publish</>}</Button>}<Button size="icon-sm" variant="ghost" onClick={deleteSite} disabled={Boolean(busy)} aria-label="Hapus website"><Trash2 aria-hidden="true"/></Button></div></section>
            <label className="block max-w-sm text-xs font-medium text-ink" htmlFor="webku-title-edit">Judul website<input id="webku-title-edit" value={title} onChange={(event) => { setTitle(event.target.value); setDirty(true); }} maxLength={80} className="mt-1.5 w-full rounded-[5px] border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent" /></label>
            <CodeWorkspace key={site.id} initialFiles={site.files} onFilesChange={(next) => { setFiles(next); setDirty(true); }} onExternalSave={saveSite} editorHeight="h-[300px] sm:h-[400px] lg:h-[480px]" />
            {site.status === "published" ? <p className="text-xs text-muted">Link publik: <a className="text-accent-text underline" href={`https://${site.subdomain}.learncode.web.id`} target="_blank" rel="noreferrer">https://{site.subdomain}.learncode.web.id</a> · <Link href={`/webku/report/${site.id}`} className="underline underline-offset-2 hover:text-ink">Laporkan penyalahgunaan</Link></p> : <p className="text-xs text-muted">Preview berjalan di iframe tersandbox. Kode hanya diunggah ke project pada akun Vercel milikmu saat kamu menekan Publish.</p>}
            <section className="rounded-[8px] border border-line bg-surface p-4"><div className="flex items-center gap-2"><CircleHelp className="size-4 text-accent-text" aria-hidden="true"/><h2 className="text-sm font-semibold text-ink">Bantuan AI Tutor</h2><span className="ml-auto text-[10px] text-muted">memakai kuota harian AI Tutor</span></div><form onSubmit={askAi} className="mt-3 flex flex-col gap-2 sm:flex-row"><input value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={4000} placeholder="Tanyakan tentang kode atau desainmu…" className="min-w-0 flex-1 rounded-[5px] border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"/><Button type="submit" size="sm" disabled={aiBusy || !question.trim()}>{aiBusy ? <><LoaderCircle className="animate-spin"/> Berpikir…</> : "Tanya AI"}</Button></form>{answer ? <div className="mt-3 whitespace-pre-wrap rounded-[5px] bg-surface-2 p-3 text-sm leading-relaxed text-ink-soft">{answer}</div> : null}<p className="mt-2 text-[10px] leading-relaxed text-muted">AI menerima cuplikan kode saat ini. Tidak menjalankan kode dan tidak menerapkan perubahan otomatis.</p></section>
          </> : <section className="flex min-h-64 flex-col items-center justify-center rounded-[8px] border border-dashed border-line-strong bg-surface px-6 text-center"><Globe2 className="size-8 text-accent-text" aria-hidden="true"/><h2 className="mt-3 text-lg font-semibold text-ink">Buat website pertamamu</h2><p className="mt-1 max-w-md text-sm leading-relaxed text-muted">Tulis kode di panel kiri dan pratinjau langsung. WebKu menyimpan draf pada akunmu dan hanya memublikasikan ke Vercel milikmu.</p>{sites.length ? <p className="mt-3 text-xs text-muted">Pilih website di daftar kiri atau buat yang baru.</p> : null}</section>}
        </main>
      </div>
      <footer className="mt-8 border-t border-line pt-4 text-xs text-muted"><Link href="/playground" className="underline underline-offset-2">Coba Playground</Link><span className="px-2" aria-hidden="true">·</span><span>Hanya HTML, CSS, dan JavaScript statis yang didukung.</span></footer>
    </div>
  );
}
