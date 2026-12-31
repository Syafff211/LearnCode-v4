"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  Code2,
  ExternalLink,
  Globe2,
  Link2Off,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Unplug,
} from "lucide-react";
import { toast } from "sonner";

import { CodeWorkspace } from "@/components/playground/code-workspace";
import { Button } from "@/components/ui/button";
import type { PlaygroundFiles } from "@/lib/playground";

type Site = {
  id: string;
  subdomain: string;
  title: string;
  files: PlaygroundFiles;
  status: "draft" | "deploying" | "published" | "disabled" | "error";
  deployment_url: string | null;
  last_error: string | null;
  published_at: string | null;
};
type Connection = { connected: boolean; username: string | null };
type FilePatch = Partial<PlaygroundFiles>;
type CopilotFile = { key: keyof PlaygroundFiles; filename: string; label: string };

const copilotFiles: CopilotFile[] = [
  { key: "html", filename: "index.html", label: "HTML" },
  { key: "css", filename: "styles.css", label: "CSS" },
  { key: "js", filename: "script.js", label: "JavaScript" },
];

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
  return {
    draft: "Draf",
    deploying: "Sedang deploy",
    published: "Online",
    disabled: "Dinonaktifkan",
    error: "Perlu dicoba lagi",
  }[status];
}

function parseCopilotPatch(text: string): { answer: string; patch: FilePatch | null } {
  const patch: FilePatch = {};
  const languageToFile: Record<string, keyof PlaygroundFiles> = {
    html: "html",
    css: "css",
    js: "js",
    javascript: "js",
  };
  const pattern = /```(html|css|javascript|js)\s*\r?\n([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  let answer = text;
  while ((match = pattern.exec(text)) !== null) {
    const key = languageToFile[match[1]!.toLowerCase()];
    if (!key) continue;
    patch[key] = match[2]!.replace(/^\r?\n|\r?\n$/g, "");
    const filename = copilotFiles.find((file) => file.key === key)?.filename ?? key;
    answer = answer.replace(match[0], `Usulan perubahan disiapkan untuk ${filename}.`);
  }
  return { answer: answer.trim(), patch: Object.keys(patch).length ? patch : null };
}

export function WebkuWorkspace({ initialStatus }: { initialStatus?: string }) {
  const [sites, setSites] = React.useState<Site[]>([]);
  const [connection, setConnection] = React.useState<Connection>({ connected: false, username: null });
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const selectedIdRef = React.useRef<string | null>(null);
  const [view, setView] = React.useState<"list" | "editor">("list");
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [busy, setBusy] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);
  const [subdomain, setSubdomain] = React.useState("");
  const [newSiteTitle, setNewSiteTitle] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [files, setFiles] = React.useState<PlaygroundFiles>(defaults);
  const [copilotPrompt, setCopilotPrompt] = React.useState("");
  const [copilotAnswer, setCopilotAnswer] = React.useState("");
  const [copilotPatch, setCopilotPatch] = React.useState<FilePatch | null>(null);
  const [aiBusy, setAiBusy] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const site = sites.find((item) => item.id === selectedId) ?? null;

  const refresh = React.useCallback(async () => {
    const response = await fetch("/api/webku/sites", { cache: "no-store" });
    if (!response.ok) throw new Error(await readError(response));
    const data = await response.json() as { sites: Site[]; vercel: Connection };
    setLoadError("");
    setSites(data.sites);
    setConnection(data.vercel);

    const selected = data.sites.find((item) => item.id === selectedIdRef.current) ?? null;
    if (selected) {
      setTitle(selected.title);
      setFiles(selected.files);
    } else if (selectedIdRef.current) {
      selectedIdRef.current = null;
      setSelectedId(null);
      setView("list");
      setDirty(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(refresh)
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "WebKu belum dapat dimuat.";
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => setLoading(false));
  }, [refresh]);

  function selectSite(item: Site) {
    selectedIdRef.current = item.id;
    setSelectedId(item.id);
    setFiles(item.files);
    setTitle(item.title);
    setDirty(false);
    setCopilotPrompt("");
    setCopilotAnswer("");
    setCopilotPatch(null);
    setView("editor");
  }

  function backToSites() {
    if (dirty && !window.confirm("Ada perubahan yang belum disimpan. Tetap kembali ke daftar website?")) return;
    selectedIdRef.current = null;
    setSelectedId(null);
    setDirty(false);
    setView("list");
  }

  React.useEffect(() => {
    if (initialStatus === "connected") toast.success("Akun Vercel berhasil dihubungkan.");
    if (initialStatus === "error") toast.error("Koneksi Vercel belum berhasil. Periksa konfigurasi OAuth dan coba lagi.");
  }, [initialStatus]);

  async function createSite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    try {
      const response = await fetch("/api/webku/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subdomain, title: newSiteTitle || subdomain }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { site: Site };
      await refresh();
      selectSite(result.site);
      setSubdomain("");
      setNewSiteTitle("");
      setShowCreate(false);
      toast.success("Website dibuat sebagai draf. Yuk mulai edit kodenya.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Website belum bisa dibuat.");
    } finally {
      setBusy("");
    }
  }

  async function saveSite() {
    if (!site) return;
    setBusy("save");
    try {
      const response = await fetch(`/api/webku/sites/${site.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, files }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setDirty(false);
      await refresh();
      toast.success("Perubahan website tersimpan di akunmu.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Perubahan belum tersimpan.");
    } finally {
      setBusy("");
    }
  }

  async function publishSite() {
    if (!site) return;
    setBusy("publish");
    try {
      if (dirty) {
        const saveResponse = await fetch(`/api/webku/sites/${site.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, files }),
        });
        if (!saveResponse.ok) throw new Error(await readError(saveResponse));
        setDirty(false);
      }
      const response = await fetch(`/api/webku/sites/${site.id}/publish`, { method: "POST" });
      if (!response.ok) throw new Error(await readError(response));
      await refresh();
      toast.success("Website berhasil dipublikasikan ke akun Vercel-mu.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Publikasi belum berhasil.");
      await refresh().catch(() => undefined);
    } finally {
      setBusy("");
    }
  }

  async function unpublishSite(item: Site) {
    if (!window.confirm(`Unpublish ${item.subdomain}.learncode.web.id? Draf dan kode tetap tersimpan.`)) return;
    setBusy(`unpublish-${item.id}`);
    try {
      const response = await fetch(`/api/webku/sites/${item.id}/publish`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      await refresh();
      toast.success("Website di-unpublish. Draf tetap tersimpan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Website belum berhasil di-unpublish.");
    } finally {
      setBusy("");
    }
  }

  async function deleteSite(item: Site) {
    if (!window.confirm(`Hapus ${item.subdomain}.learncode.web.id beserta drafnya? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusy(`delete-${item.id}`);
    try {
      const response = await fetch(`/api/webku/sites/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      if (selectedIdRef.current === item.id) {
        selectedIdRef.current = null;
        setSelectedId(null);
        setView("list");
        setDirty(false);
      }
      await refresh();
      toast.success("Website dihapus.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Website belum bisa dihapus.");
    } finally {
      setBusy("");
    }
  }

  async function askCopilot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!copilotPrompt.trim()) return;
    setAiBusy(true);
    setCopilotAnswer("");
    setCopilotPatch(null);
    try {
      const code = `HTML (index.html):\n${files.html}\n\nCSS (styles.css):\n${files.css}\n\nJavaScript (script.js):\n${files.js}`.slice(0, 7900);
      const message = `${copilotPrompt.trim()}\n\nKamu adalah Copilot untuk editor WebKu. Jawab dalam bahasa Indonesia, singkat dan jelas. Jika diminta mengubah atau membuat kode, tulis ringkasan singkat lalu berikan isi LENGKAP setiap file yang berubah dalam code fence dengan label html, css, atau javascript (contoh: \`\`\`css). Jangan gunakan code fence untuk potongan kode parsial, diff, atau penjelasan. Jangan tulis ulang file yang tidak perlu diubah. Jika pertanyaan hanya meminta penjelasan tanpa perubahan kode, jangan sertakan code fence.`;
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "free_chat", message, code, codeLanguage: "html", language: "id" }),
      });
      if (!response.ok) throw new Error(await readError(response));
      if (!response.body) throw new Error("Respons AI kosong.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let output = "";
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
          if (item.type === "delta" && item.text) {
            output += item.text;
            setCopilotAnswer((current) => current + item.text);
          }
          if (item.type === "error") streamError = item.message ?? "AI Tutor belum dapat menjawab.";
        }
      }
      if (streamError) throw new Error(streamError);
      const parsed = parseCopilotPatch(output);
      setCopilotAnswer(parsed.answer || (parsed.patch ? "Siap. Tinjau file yang berubah, lalu terapkan ke editor." : ""));
      setCopilotPatch(parsed.patch);
      if (!output.trim()) throw new Error("AI belum memberikan jawaban. Coba lagi.");
      setCopilotPrompt("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI Copilot belum tersedia.");
    } finally {
      setAiBusy(false);
    }
  }

  function applyCopilotPatch() {
    if (!copilotPatch) return;
    setFiles((current) => ({ ...current, ...copilotPatch }));
    setDirty(true);
    setCopilotPatch(null);
    toast.success("Perubahan AI diterapkan ke editor. Jalankan preview dan simpan jika sudah cocok.");
  }

  async function disconnectVercel() {
    if (!window.confirm("Putuskan akun Vercel? Semua situs harus di-unpublish lebih dulu.")) return;
    setBusy("disconnect");
    try {
      const response = await fetch("/api/webku/vercel", { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      await refresh();
      toast.success("Akun Vercel diputuskan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Akun Vercel belum bisa diputuskan.");
    } finally {
      setBusy("");
    }
  }

  const statusStyle: Record<Site["status"], string> = {
    draft: "border-line text-muted bg-surface-2",
    deploying: "border-highlight/30 text-highlight bg-highlight/10",
    published: "border-ok/30 text-ok bg-ok-soft",
    disabled: "border-danger/30 text-danger bg-danger-soft",
    error: "border-danger/30 text-danger bg-danger-soft",
  };

  return (
    <div className="container-lc py-7 sm:py-10">
      {view === "list" ? (
        <>
          <header className="flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Tools · WebKu</p>
              <h1 className="display-section mt-2">Website kamu</h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                Semua situsmu ada di sini. Buka editor untuk lanjut mengerjakan atau buat website baru.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-xs text-muted">{sites.length}/3 website</span>
              {sites.length < 3 ? (
                <Button size="sm" onClick={() => setShowCreate((current) => !current)} aria-expanded={showCreate}>
                  {showCreate ? <ArrowLeft aria-hidden="true" /> : <Plus aria-hidden="true" />}
                  {showCreate ? "Tutup form" : "Website baru"}
                </Button>
              ) : null}
            </div>
          </header>

          <section className="mt-5 flex flex-col gap-3 rounded-[8px] border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 flex size-9 items-center justify-center rounded-[6px] ${connection.connected ? "bg-ok-soft text-ok" : "bg-surface-2 text-muted"}`}>
                <Globe2 className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink">{connection.connected ? `Vercel terhubung${connection.username ? ` · @${connection.username}` : ""}` : "Hubungkan akun Vercel"}</h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                  {connection.connected
                    ? "Situs yang kamu publish dibuat di akun Vercel milikmu. Project dan deployment bukan milik LearnCode."
                    : "Publish akan mengirim situs ke akun Vercel yang kamu pilih, bukan ke akun LearnCode."}
                </p>
              </div>
            </div>
            {connection.connected ? (
              <Button variant="ghost" size="sm" onClick={disconnectVercel} disabled={busy === "disconnect"}><Unplug aria-hidden="true" /> Putuskan</Button>
            ) : (
              <Button asChild size="sm"><a href="/api/webku/vercel/connect">Hubungkan Vercel <ArrowUpRight aria-hidden="true" /></a></Button>
            )}
          </section>

          {showCreate ? (
            <section className="mt-5 rounded-[8px] border border-line bg-surface p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-9 items-center justify-center rounded-[6px] bg-accent-soft text-accent-text"><Plus className="size-4" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-sm font-semibold text-ink">Buat website baru</h2>
                  <p className="mt-1 text-xs text-muted">Nama subdomain menjadi URL situsmu dan tidak bisa diubah nanti.</p>
                </div>
              </div>
              <form onSubmit={createSite} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                <label className="block text-xs font-medium text-ink" htmlFor="webku-subdomain">
                  Nama subdomain
                  <span className="mt-1.5 flex">
                    <input id="webku-subdomain" value={subdomain} onChange={(event) => setSubdomain(event.target.value)} required minLength={3} maxLength={32} pattern="[a-zA-Z0-9-]+" placeholder="nama-kamu" className="min-w-0 flex-1 rounded-l-[5px] border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent" />
                    <span className="flex items-center rounded-r-[5px] border border-l-0 border-line bg-surface-2 px-2.5 text-[10px] text-muted">.learncode.web.id</span>
                  </span>
                </label>
                <label className="block text-xs font-medium text-ink" htmlFor="webku-title">Judul website <span className="font-normal text-muted">(opsional)</span>
                  <input id="webku-title" value={newSiteTitle} onChange={(event) => setNewSiteTitle(event.target.value)} maxLength={80} placeholder="Portofolio, toko, atau blog…" className="mt-1.5 w-full rounded-[5px] border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent" />
                </label>
                <Button type="submit" size="sm" disabled={busy === "create"}>
                  {busy === "create" ? <LoaderCircle className="animate-spin" /> : <Plus aria-hidden="true" />}
                  Buat website
                </Button>
              </form>
              <p className="mt-3 text-[11px] text-muted">Hindari nama lengkap atau informasi pribadi di alamat situs publik.</p>
            </section>
          ) : null}

          <section className="mt-6" aria-labelledby="webku-sites-heading">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="webku-sites-heading" className="text-sm font-semibold text-ink">Situs tersimpan</h2>
              <span className="text-xs text-muted">Maksimal 3 per akun</span>
            </div>
            {loading ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2].map((item) => <div key={item} className="h-44 animate-pulse rounded-[8px] border border-line bg-surface" />)}
              </div>
            ) : loadError ? (
              <div role="alert" className="flex flex-col gap-3 rounded-[8px] border border-danger/30 bg-danger-soft p-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-danger">{loadError}</p>
                <Button variant="secondary" size="sm" onClick={() => { setLoading(true); void refresh().catch((error: unknown) => setLoadError(error instanceof Error ? error.message : "WebKu belum dapat dimuat.")).finally(() => setLoading(false)); }}>Coba lagi</Button>
              </div>
            ) : sites.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {sites.map((item) => (
                  <article key={item.id} className="group flex min-h-48 flex-col rounded-[8px] border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-surface/90">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className={`flex size-10 shrink-0 items-center justify-center rounded-[7px] ${item.status === "published" ? "bg-ok-soft text-ok" : "bg-accent-soft text-accent-text"}`}>
                          <Code2 className="size-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 pt-0.5">
                          <h3 className="truncate text-sm font-semibold text-ink">{item.title}</h3>
                          <p className="mt-1 truncate font-mono text-[10px] text-muted">{item.subdomain}.learncode.web.id</p>
                        </div>
                      </div>
                      <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] ${statusStyle[item.status]}`}>
                        <span className="size-1.5 rounded-full bg-current" />{statusLabel(item.status)}
                      </span>
                    </div>
                    {item.last_error && item.status === "error" ? <p className="mt-3 line-clamp-2 text-xs text-danger">{item.last_error}</p> : null}
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                      <span className="text-[10px] text-muted">{item.published_at ? `Online sejak ${new Date(item.published_at).toLocaleDateString("id-ID")}` : "Draf tersimpan di akunmu"}</span>
                      <div className="flex items-center gap-1">
                        {item.status === "published" ? (
                          <>
                            <Button asChild variant="ghost" size="icon-sm" aria-label={`Buka ${item.title}`} title="Buka website"><a href={`https://${item.subdomain}.learncode.web.id`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" /></a></Button>
                            <Button variant="ghost" size="icon-sm" aria-label={`Unpublish ${item.title}`} title="Unpublish" onClick={() => unpublishSite(item)} disabled={busy === `unpublish-${item.id}`}><Link2Off aria-hidden="true" /></Button>
                          </>
                        ) : null}
                        <Button variant="ghost" size="icon-sm" aria-label={`Hapus ${item.title}`} title="Hapus website" onClick={() => deleteSite(item)} disabled={busy === `delete-${item.id}`}><Trash2 aria-hidden="true" /></Button>
                        <Button size="sm" onClick={() => selectSite(item)} aria-label={`Edit ${item.title}`}><Pencil aria-hidden="true" /> Edit</Button>
                      </div>
                    </div>
                  </article>
                ))}
                {sites.length < 3 ? (
                  <button type="button" onClick={() => { setShowCreate(true); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="flex min-h-48 flex-col items-center justify-center rounded-[8px] border border-dashed border-line-strong bg-canvas p-5 text-center transition-colors hover:border-accent hover:bg-accent-soft/40">
                    <span className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-accent-text"><Plus className="size-5" aria-hidden="true" /></span>
                    <span className="mt-3 text-sm font-semibold text-ink">Buat website lain</span>
                    <span className="mt-1 text-xs text-muted">Sisa {3 - sites.length} slot website</span>
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="rounded-[8px] border border-dashed border-line-strong bg-surface px-5 py-12 text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-text"><Code2 className="size-5" aria-hidden="true" /></span>
                <h3 className="mt-3 text-base font-semibold text-ink">Belum ada website</h3>
                <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">Buat situs pertamamu, edit kode dengan editor WebKu, lalu simpan sebagai draf. Kamu bisa publish kapan saja lewat Vercel milikmu.</p>
                <Button className="mt-4" onClick={() => setShowCreate(true)}><Plus aria-hidden="true" /> Buat website pertama</Button>
              </div>
            )}
          </section>
          <footer className="mt-8 border-t border-line pt-4 text-xs text-muted">
            <Link href="/playground" className="underline underline-offset-2">Coba Playground</Link>
            <span className="px-2" aria-hidden="true">·</span>
            <span>WebKu mendukung situs statis HTML, CSS, dan JavaScript.</span>
          </footer>
        </>
      ) : site ? (
        <>
          <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Button variant="ghost" size="icon-sm" onClick={backToSites} aria-label="Kembali ke daftar website"><ArrowLeft aria-hidden="true" /></Button>
              <div className="min-w-0">
                <p className="eyebrow">WebKu <ChevronRight className="inline size-3" aria-hidden="true" /> Editor</p>
                <h1 className="mt-1 truncate text-xl font-semibold text-ink">{site.title}</h1>
                <a href={`https://${site.subdomain}.learncode.web.id`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-accent-text">
                  {site.subdomain}.learncode.web.id <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-11 sm:pl-0">
              <span className={`rounded-full border px-2.5 py-1 text-[10px] ${statusStyle[site.status]}`}>{statusLabel(site.status)}</span>
              <Button size="sm" variant="secondary" onClick={saveSite} disabled={!dirty || Boolean(busy)}>
                {busy === "save" ? <LoaderCircle className="animate-spin" /> : <Save aria-hidden="true" />}
                {busy === "save" ? "Menyimpan…" : "Simpan"}
              </Button>
              {site.status === "published" ? (
                <>
                  <Button size="sm" asChild><a href={`https://${site.subdomain}.learncode.web.id`} target="_blank" rel="noreferrer">Buka situs <ExternalLink aria-hidden="true" /></a></Button>
                  <Button size="sm" variant="ghost" onClick={() => unpublishSite(site)} disabled={Boolean(busy)}><Link2Off aria-hidden="true" /> Unpublish</Button>
                </>
              ) : (
                <Button size="sm" onClick={publishSite} disabled={!connection.connected || Boolean(busy)}>
                  {busy === "publish" ? <><LoaderCircle className="animate-spin" /> Publish…</> : <><ArrowUpRight aria-hidden="true" /> Publish</>}
                </Button>
              )}
            </div>
          </header>

          {connection.connected ? <p className="mt-4 flex items-start gap-2 rounded-[6px] border border-ok/30 bg-ok-soft px-3 py-2 text-xs leading-relaxed text-ink-soft"><Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" /> Project dan deployment berada di akun Vercel yang kamu hubungkan.</p> : null}
          {site.last_error && site.status === "error" ? <p className="mt-4 rounded-[6px] border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">{site.last_error}</p> : null}

          <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-3">
              <label className="block max-w-lg text-xs font-medium text-ink" htmlFor="webku-title-edit">Nama project
                <input id="webku-title-edit" value={title} onChange={(event) => { setTitle(event.target.value); setDirty(true); }} maxLength={80} className="mt-1.5 w-full rounded-[5px] border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent" />
              </label>
              <CodeWorkspace
                key={site.id}
                initialFiles={site.files}
                controlledFiles={files}
                onFilesChange={(next) => { setFiles(next); setDirty(true); }}
                editorHeight="h-[320px] sm:h-[440px] lg:h-[540px]"
                showExplorer
              />
              <p className="text-[11px] leading-relaxed text-muted">
                {site.status === "published" ? (
                  <>Situs live: <a className="text-accent-text underline" href={`https://${site.subdomain}.learncode.web.id`} target="_blank" rel="noreferrer">https://{site.subdomain}.learncode.web.id</a> · <Link href={`/webku/report/${site.id}`} className="underline underline-offset-2 hover:text-ink">Laporkan penyalahgunaan</Link></>
                ) : "Preview berjalan tersandbox di browser. Kode hanya dikirim ke Vercel saat kamu menekan Publish."}
              </p>
            </div>

            <aside className="min-w-0 xl:sticky xl:top-20 xl:self-start">
              <section className="overflow-hidden rounded-[8px] border border-line bg-surface">
                <div className="flex items-center gap-2 border-b border-line px-4 py-3">
                  <span className="flex size-7 items-center justify-center rounded-[5px] bg-accent-soft text-accent-text"><Sparkles className="size-4" aria-hidden="true" /></span>
                  <div><h2 className="text-sm font-semibold text-ink">Copilot</h2><p className="text-[10px] text-muted">Bantu tulis dan edit kode</p></div>
                  <span className="ml-auto text-[9px] text-muted">AI Tutor</span>
                </div>
                <div className="p-3">
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {["Buat desain lebih menarik", "Perbaiki bug", "Tambah fitur"].map((prompt) => (
                      <button key={prompt} type="button" onClick={() => setCopilotPrompt(prompt)} className="rounded-full border border-line px-2.5 py-1 text-[10px] text-muted transition-colors hover:border-accent hover:text-accent-text">{prompt}</button>
                    ))}
                  </div>
                  <form onSubmit={askCopilot}>
                    <label htmlFor="webku-copilot-prompt" className="sr-only">Instruksi untuk Copilot</label>
                    <textarea id="webku-copilot-prompt" value={copilotPrompt} onChange={(event) => setCopilotPrompt(event.target.value)} maxLength={3400} rows={4} placeholder="Contoh: tambahkan navbar responsif dan animasi ringan…" className="w-full resize-y rounded-[6px] border border-line bg-canvas px-3 py-2.5 text-xs leading-relaxed text-ink outline-none placeholder:text-muted focus:border-accent" />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[9px] text-muted">Kode saat ini dikirim sebagai konteks AI.</span>
                      <Button type="submit" size="sm" disabled={aiBusy || !copilotPrompt.trim()}>
                        {aiBusy ? <LoaderCircle className="animate-spin" /> : <Sparkles aria-hidden="true" />}
                        {aiBusy ? "Mengerjakan…" : "Tanya Copilot"}
                      </Button>
                    </div>
                  </form>
                  {copilotAnswer ? <div className="mt-3 max-h-72 overflow-y-auto rounded-[6px] border border-line bg-canvas p-3 text-xs leading-relaxed text-ink-soft"><p className="whitespace-pre-wrap">{copilotAnswer}</p></div> : null}
                  {copilotPatch ? (
                    <div className="mt-3 rounded-[6px] border border-accent/20 bg-accent-soft/40 p-3">
                      <p className="text-xs font-semibold text-ink">Usulan perubahan</p>
                      <ul className="mt-2 space-y-1.5">
                        {copilotFiles.filter((file) => typeof copilotPatch[file.key] === "string").map((file) => (
                          <li key={file.key} className="flex items-center gap-2 font-mono text-[10px] text-ink-soft"><Code2 className="size-3.5 text-accent-text" aria-hidden="true" />{file.filename}<span className="ml-auto text-muted">siap diterapkan</span></li>
                        ))}
                      </ul>
                      <Button size="sm" className="mt-3 w-full" onClick={applyCopilotPatch}><Check aria-hidden="true" /> Terapkan ke editor</Button>
                    </div>
                  ) : null}
                  <p className="mt-3 text-[10px] leading-relaxed text-muted">Tinjau hasil Copilot sebelum diterapkan. Perubahan masuk ke editor sebagai draf dan belum dipublikasikan.</p>
                </div>
              </section>
              <section className="mt-3 rounded-[8px] border border-line bg-surface p-4">
                <h2 className="flex items-center gap-2 text-xs font-semibold text-ink"><CircleHelp className="size-4 text-accent-text" aria-hidden="true" /> Tips WebKu</h2>
                <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-muted"><li>Gunakan HTML, CSS, dan JavaScript statis.</li><li>Tekan Run untuk melihat preview setelah mengubah kode.</li><li>Jangan taruh password atau API key di situs publik.</li></ul>
              </section>
            </aside>
          </div>
          <footer className="mt-6 border-t border-line pt-4 text-xs text-muted"><button type="button" onClick={backToSites} className="underline underline-offset-2 hover:text-ink">Kembali ke website kamu</button><span className="px-2" aria-hidden="true">·</span><Link href="/webku/docs" className="underline underline-offset-2 hover:text-ink">Dokumentasi WebKu</Link></footer>
        </>
      ) : null}
    </div>
  );
}
