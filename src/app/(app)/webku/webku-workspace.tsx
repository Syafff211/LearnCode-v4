"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleHelp,
  Code2,
  ExternalLink,
  Files,
  FileCode2,
  FileJson2,
  Globe2,
  Link2Off,
  LoaderCircle,
  History,
  Moon,
  PanelRightClose,
  Palette,
  Pencil,
  Play,
  Search,
  Settings,
  Sun,
  Terminal,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Unplug,
  X,
} from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { CodeWorkspace, type FileKey } from "@/components/playground/code-workspace";
import { useImmersiveShell } from "@/components/app/learning-shell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
type VersionSnapshot = {
  id: string;
  createdAt: string;
  label: string;
  title: string;
  files: PlaygroundFiles;
};
type MobilePanel = "files" | "code" | "preview" | "copilot";
type CopilotMessage = { id: string; role: "user" | "assistant"; content: string };
type ChatSessionSummary = { id: string; title: string; updated_at: string };
type ActivityPanel = "none" | "explorer" | "search" | "history" | "copilot" | "settings";
type FilePatch = Partial<PlaygroundFiles>;

const VERSION_HISTORY_LIMIT = 10;
const versionStorageKey = (siteId: string) => `learncode-webku-history-${siteId}`;

function createVersionSnapshot(label: string, title: string, files: PlaygroundFiles): VersionSnapshot {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    label,
    title,
    files: { ...files },
  };
}

function readVersionHistory(siteId: string): VersionSnapshot[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(versionStorageKey(siteId)) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is VersionSnapshot =>
      item && typeof item === "object" &&
      typeof item.id === "string" && typeof item.createdAt === "string" &&
      typeof item.label === "string" && typeof item.title === "string" &&
      item.files && typeof item.files.html === "string" &&
      typeof item.files.css === "string" && typeof item.files.js === "string",
    ).slice(0, VERSION_HISTORY_LIMIT);
  } catch {
    return [];
  }
}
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

function summarizeFileChange(before: string, after: string) {
  const oldLines = before.split("\n");
  const newLines = after.split("\n");
  const oldSet = new Set(oldLines.map((line) => line.trim()).filter(Boolean));
  const newSet = new Set(newLines.map((line) => line.trim()).filter(Boolean));
  const added = [...newSet].filter((line) => !oldSet.has(line));
  const removed = [...oldSet].filter((line) => !newSet.has(line));
  const details = [
    added.length ? `${added.length} baris baru` : "",
    removed.length ? `${removed.length} baris dihapus` : "",
  ].filter(Boolean).join(" · ");
  const excerpt = added[0] ?? removed[0] ?? "Isi file diperbarui.";
  return { details: details || "Perubahan kecil pada isi file", excerpt: excerpt.slice(0, 100) };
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
  const setImmersiveShell = useImmersiveShell();
  const workspaceRef = React.useRef<HTMLDivElement | null>(null);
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
  const [copilotMessages, setCopilotMessages] = React.useState<CopilotMessage[]>([]);
  const [copilotConversationId, setCopilotConversationId] = React.useState<string | null>(null);
  const [copilotMode, setCopilotMode] = React.useState<"ask" | "edit">("ask");
  const [contextFiles, setContextFiles] = React.useState<FileKey[]>(["html", "css", "js"]);
  const [aiRemaining, setAiRemaining] = React.useState<number | null>(null);
  const [chatSessions, setChatSessions] = React.useState<ChatSessionSummary[]>([]);
  const [sessionHistoryOpen, setSessionHistoryOpen] = React.useState(false);
  const [copilotPatch, setCopilotPatch] = React.useState<FilePatch | null>(null);
  const [copilotBaseFiles, setCopilotBaseFiles] = React.useState<PlaygroundFiles>(defaults);
  const [copilotUndoFiles, setCopilotUndoFiles] = React.useState<PlaygroundFiles | null>(null);
  const [copilotUndoAfter, setCopilotUndoAfter] = React.useState<PlaygroundFiles | null>(null);
  const [autoPreviewFiles, setAutoPreviewFiles] = React.useState<PlaygroundFiles | null>(null);
  const [expandedChanges, setExpandedChanges] = React.useState<Set<keyof PlaygroundFiles>>(() => new Set());
  const [aiBusy, setAiBusy] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [copilotOpen, setCopilotOpen] = React.useState(true);
  const [mobilePanel, setMobilePanel] = React.useState<MobilePanel>("code");
  const [activityPanel, setActivityPanel] = React.useState<ActivityPanel>("explorer");
  const [openTabs, setOpenTabs] = React.useState<FileKey[]>(["html"]);
  const [activeFile, setActiveFile] = React.useState<FileKey>("html");
  const [explorerWidth, setExplorerWidth] = React.useState(236);
  const [copilotWidth, setCopilotWidth] = React.useState(340);
  const [isDark, setIsDark] = React.useState(true);
  const [consoleOpen, setConsoleOpen] = React.useState(true);
  const [previewOpen, setPreviewOpen] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [cursorPosition, setCursorPosition] = React.useState({ line: 1, column: 1 });
  const [resizeTarget, setResizeTarget] = React.useState<"explorer" | "copilot" | null>(null);
  const [showTips, setShowTips] = React.useState(false);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [versionHistory, setVersionHistory] = React.useState<VersionSnapshot[]>([]);
  const versionHistoryRef = React.useRef<VersionSnapshot[]>([]);
  const site = sites.find((item) => item.id === selectedId) ?? null;
  const currentSiteId = site?.id;

  React.useEffect(() => {
    setImmersiveShell(view === "editor");
    return () => setImmersiveShell(false);
  }, [setImmersiveShell, view]);

  React.useEffect(() => {
    if (!resizeTarget) return;
    function onPointerMove(event: PointerEvent) {
      const bounds = workspaceRef.current?.getBoundingClientRect();
      if (!bounds) return;
      if (resizeTarget === "explorer") setExplorerWidth(Math.max(160, Math.min(380, event.clientX - bounds.left - 44)));
      else setCopilotWidth(Math.max(280, Math.min(520, bounds.right - event.clientX)));
    }
    function onPointerUp() { setResizeTarget(null); }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [resizeTarget]);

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
    setCopilotMessages([]);
    setCopilotConversationId(null);
    setCopilotPatch(null);
    setCopilotBaseFiles(item.files);
    setCopilotUndoFiles(null);
    setCopilotUndoAfter(null);
    setAutoPreviewFiles(null);
    setExpandedChanges(new Set());
    const savedVersions = readVersionHistory(item.id);
    versionHistoryRef.current = savedVersions;
    setVersionHistory(savedVersions);
    setHistoryOpen(false);
    setMobilePanel("code");
    setActivityPanel("explorer");
    setOpenTabs(["html"]);
    setActiveFile("html");
    setView("editor");
  }

  function recordVersion(label: string, snapshotFiles: PlaygroundFiles = files, snapshotTitle = title) {
    if (!site) return;
    const snapshot = createVersionSnapshot(label, snapshotTitle, snapshotFiles);
    const next = [snapshot, ...versionHistoryRef.current].slice(0, VERSION_HISTORY_LIMIT);
    versionHistoryRef.current = next;
    setVersionHistory(next);
    try {
      window.localStorage.setItem(versionStorageKey(site.id), JSON.stringify(next));
    } catch {
      toast.error("Riwayat versi tidak dapat disimpan di browser ini.");
    }
  }

  function restoreVersion(snapshot: VersionSnapshot) {
    recordVersion("Sebelum memulihkan versi");
    setTitle(snapshot.title);
    setFiles({ ...snapshot.files });
    setDirty(true);
    setCopilotPatch(null);
    setHistoryOpen(false);
    toast.success(`Versi “${snapshot.label}” dipulihkan ke editor. Simpan atau publish untuk menerapkannya.`);
  }

  function openFile(file: FileKey) {
    setOpenTabs((current) => current.includes(file) ? current : [...current, file]);
    setActiveFile(file);
    setMobilePanel("code");
    setActivityPanel("explorer");
  }

  function closeFile(file: FileKey) {
    const next = openTabs.filter((item) => item !== file);
    if (activeFile === file && next.length) setActiveFile(next[next.length - 1]!);
    if (!next.length) {
      setOpenTabs(["html"]);
      setActiveFile("html");
    } else {
      setOpenTabs(next);
    }
  }

  function backToSites() {
    if (dirty && !window.confirm("Ada perubahan yang belum disimpan. Tetap kembali ke daftar website?")) return;
    selectedIdRef.current = null;
    setSelectedId(null);
    setDirty(false);
    setView("list");
  }

  React.useEffect(() => {
    if (!currentSiteId) return;
    let active = true;
    void fetch("/api/ai/usage", { cache: "no-store" })
      .then((response) => response.ok ? response.json() as Promise<{ remaining: number }> : null)
      .then((usage) => { if (active && usage && Number.isFinite(usage.remaining)) setAiRemaining(usage.remaining); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [currentSiteId]);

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
    if (dirty) recordVersion("Sebelum simpan");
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
        recordVersion("Sebelum publish");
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

  function startNewCopilotChat() {
    setCopilotConversationId(null);
    setCopilotMessages([]);
    setCopilotPatch(null);
    setCopilotPrompt("");
    setExpandedChanges(new Set());
    setSessionHistoryOpen(false);
  }

  async function openCopilotHistory() {
    setChatSessions([]);
    setSessionHistoryOpen(true);
    try {
      const response = await fetch("/api/ai/conversations", { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json() as { conversations: ChatSessionSummary[] };
      setChatSessions(data.conversations);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Riwayat Copilot tidak dapat dimuat.");
    }
  }

  async function openCopilotSession(session: ChatSessionSummary) {
    try {
      const response = await fetch(`/api/ai/conversations/${session.id}`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json() as { messages: Array<{ id: string; role: "user" | "assistant"; content: string }> };
      setCopilotConversationId(session.id);
      setCopilotMessages(data.messages.map(({ id, role, content }) => ({ id, role, content })));
      setCopilotPatch(null);
      setSessionHistoryOpen(false);
      setCopilotOpen(true);
      setActivityPanel("copilot");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Percakapan belum bisa dibuka.");
    }
  }

  async function askCopilot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = copilotPrompt.trim();
    if (!question) return;
    const assistantId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    setCopilotMessages((current) => [...current, { id: `user-${assistantId}`, role: "user", content: question }, { id: assistantId, role: "assistant", content: "" }]);
    setAiBusy(true);
    setCopilotPatch(null);
    setCopilotBaseFiles({ ...files });
    setExpandedChanges(new Set());
    try {
      const code = copilotFiles.filter((file) => contextFiles.includes(file.key)).map((file) => `${file.label} (${file.filename}):\n${files[file.key]}`).join("\n\n").slice(0, 7900);
      const behavior = copilotMode === "edit"
        ? "Jika diminta mengubah kode, ringkas perubahan lalu berikan isi LENGKAP setiap file yang berubah dalam fenced code block berlabel html, css, atau javascript. Jangan tulis ulang file yang tidak berubah."
        : "Jawab sebagai percakapan tanya jawab. Gunakan markdown bila membantu; berikan kode hanya jika pengguna meminta contoh.";
      const message = `${question}\n\nKamu adalah Copilot editor WebKu. Jawab dalam bahasa Indonesia secara ringkas dan jelas. ${behavior}`;
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "free_chat", message, code, codeLanguage: "html", language: "id", conversationId: copilotConversationId ?? undefined }),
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
          const item = JSON.parse(line.slice(6)) as { type: string; text?: string; message?: string; conversationId?: string; remaining?: number };
          if (item.type === "start") {
            if (item.conversationId) setCopilotConversationId(item.conversationId);
            if (typeof item.remaining === "number") setAiRemaining(item.remaining);
          }
          if (item.type === "delta" && item.text) {
            output += item.text;
            setCopilotMessages((current) => current.map((messageItem) => messageItem.id === assistantId ? { ...messageItem, content: messageItem.content + item.text } : messageItem));
          }
          if (item.type === "error") streamError = item.message ?? "AI Tutor belum dapat menjawab.";
        }
      }
      if (streamError) throw new Error(streamError);
      const parsed = parseCopilotPatch(output);
      const answer = copilotMode === "edit"
        ? parsed.answer || (parsed.patch ? "Siap. Tinjau file yang berubah, lalu terapkan ke editor." : "")
        : output.trim();
      setCopilotMessages((current) => current.map((messageItem) => messageItem.id === assistantId ? { ...messageItem, content: answer } : messageItem));
      setCopilotPatch(copilotMode === "edit" ? parsed.patch : null);
      if (!output.trim()) throw new Error("AI belum memberikan jawaban. Coba lagi.");
      setCopilotPrompt("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI Copilot belum tersedia.";
      setCopilotMessages((current) => current.map((messageItem) => messageItem.id === assistantId ? { ...messageItem, content: `Belum berhasil: ${message}` } : messageItem));
      toast.error(message);
    } finally {
      setAiBusy(false);
    }
  }

  function cancelCopilotPatch() {
    setCopilotPatch(null);
    setExpandedChanges(new Set());
    setCopilotMessages((current) => [...current, { id: `cancel-${Date.now().toString(36)}`, role: "assistant", content: "Usulan perubahan dibatalkan. Kode di editor tidak berubah." }]);
  }

  function applyCopilotPatch() {
    if (!copilotPatch) return;
    const previousFiles = { ...files };
    const nextFiles = { ...files, ...copilotPatch };
    recordVersion("Sebelum perubahan Copilot", previousFiles);
    setCopilotUndoFiles(previousFiles);
    setCopilotUndoAfter(nextFiles);
    setFiles(nextFiles);
    setAutoPreviewFiles(nextFiles);
    setDirty(true);
    setCopilotPatch(null);
    setExpandedChanges(new Set());
    toast.success("Perubahan diterapkan dan preview dijalankan otomatis.");
  }

  function undoCopilotPatch() {
    if (!copilotUndoFiles || !copilotUndoAfter) return;
    const canUndo = copilotFiles.every((file) => files[file.key] === copilotUndoAfter[file.key]);
    if (!canUndo) {
      toast.error("Ada perubahan lanjutan di editor. Pulihkan versi sebelumnya dari riwayat agar perubahan tidak hilang.");
      return;
    }
    const previousFiles = { ...copilotUndoFiles };
    recordVersion("Sebelum urungkan Copilot");
    setFiles(previousFiles);
    setAutoPreviewFiles(previousFiles);
    setCopilotUndoFiles(null);
    setCopilotUndoAfter(null);
    setDirty(true);
    toast.success("Perubahan Copilot diurungkan dan preview diperbarui.");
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
    <div className={view === "editor" ? "w-full min-w-0 p-0" : "container-lc py-7 sm:py-10"}>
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
            <div ref={workspaceRef} className={`flex h-dvh min-h-0 w-full flex-col overflow-hidden ${isDark ? "dark" : ""} bg-canvas text-ink`}>
              <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-2 sm:px-3">
                <Button variant="ghost" size="sm" onClick={backToSites} aria-label="Kembali ke daftar WebKu" title="Kembali">
                  <ArrowLeft aria-hidden="true" /><span className="hidden sm:inline">Kembali</span>
                </Button>
                <span className="h-6 w-px bg-line" aria-hidden="true" />
                <input
                  aria-label="Nama project"
                  value={title}
                  onChange={(event) => { setTitle(event.target.value); setDirty(true); }}
                  maxLength={80}
                  className="min-w-0 max-w-64 flex-1 rounded-[4px] border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-ink outline-none hover:border-line-strong focus:border-accent"
                />
                <span className={`hidden rounded-full border px-2 py-1 text-[10px] sm:inline-flex ${statusStyle[site.status]}`}>
                  {dirty && site.status === "published" ? "Belum dipublikasikan" : statusLabel(site.status)}
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-1">
                  <Button size="sm" onClick={() => setAutoPreviewFiles({ ...files })} title="Jalankan preview">
                    <Play aria-hidden="true" /> <span className="hidden sm:inline">Run</span>
                  </Button>
                  <Button variant="secondary" size="sm" onClick={saveSite} disabled={!dirty || Boolean(busy)} title="Simpan draf">
                    {busy === "save" ? <LoaderCircle className="animate-spin" /> : <Save aria-hidden="true" />}<span className="hidden sm:inline">Simpan</span>
                  </Button>
                  {site.status !== "published" || dirty ? (
                    <Button size="sm" onClick={publishSite} disabled={!connection.connected || Boolean(busy)} title={site.status === "published" ? "Publish ulang perubahan" : "Publish situs"}>
                      {busy === "publish" ? <LoaderCircle className="animate-spin" /> : <ArrowUpRight aria-hidden="true" />}<span className="hidden md:inline">{site.status === "published" ? "Publish ulang" : "Publish"}</span>
                    </Button>
                  ) : null}
                  <span className="group relative hidden sm:inline-flex">
                    <span role="img" tabIndex={0} aria-label={connection.connected ? `Vercel terhubung${connection.username ? ` sebagai @${connection.username}` : ""}` : "Vercel belum terhubung"} className={`inline-flex size-8 items-center justify-center ${connection.connected ? "text-ok" : "text-muted"}`}><Globe2 className="size-4" /></span>
                    <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-50 mt-2 hidden w-56 rounded border border-line bg-surface p-2 text-[10px] leading-relaxed text-ink shadow-md group-hover:block group-focus-within:block">{connection.connected ? `Vercel terhubung${connection.username ? ` · @${connection.username}` : ""}. Situs dipublish ke akunmu.` : "Vercel belum terhubung. Hubungkan dari halaman WebKu sebelum publish."}</span>
                  </span>
                  {site.status === "published" ? (
                    <>
                      <Button asChild variant="ghost" size="icon-sm" aria-label="Buka situs" title="Buka situs">
                        <a href={`https://${site.subdomain}.learncode.web.id`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" /></a>
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => unpublishSite(site)} disabled={Boolean(busy)} aria-label="Unpublish situs" title="Unpublish"><Link2Off aria-hidden="true" /></Button>
                    </>
                  ) : null}
                  <div className="relative hidden sm:block">
                    <Button variant={showTips ? "secondary" : "ghost"} size="icon-sm" aria-label="Tips WebKu" title="Tips WebKu" onClick={() => setShowTips((open) => !open)}><CircleHelp aria-hidden="true" /></Button>
                    {showTips ? <div role="dialog" aria-label="Tips WebKu" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-[7px] border border-line bg-surface p-3 text-xs shadow-lg"><strong>Tips WebKu</strong><p className="mt-1 text-muted">Preview tersandbox. Perubahan kode baru dipublikasikan ketika kamu menekan Publish.</p></div> : null}
                  </div>
                  <Button variant="ghost" size="icon-sm" aria-label={`Ganti tema ke ${isDark ? "terang" : "gelap"}`} title={`Tema ${isDark ? "gelap" : "terang"}`} onClick={() => setIsDark((dark) => !dark)}>{isDark ? <Sun /> : <Moon />}</Button>
                </span>
              </header>
            <nav role="tablist" aria-label="Panel editor WebKu" className="grid h-11 shrink-0 grid-cols-4 border-b border-line bg-surface lg:hidden">
              {([
                ["files", "File", Files],
                ["code", "Kode", Code2],
                ["preview", "Preview", Globe2],
                ["copilot", "Copilot", Sparkles],
              ] as const).map(([panel, label, Icon]) => (
                <button
                  key={panel}
                  type="button"
                  role="tab"
                  aria-selected={mobilePanel === panel}
                  onClick={() => {
                    setMobilePanel(panel);
                    if (panel === "files" || panel === "code" || panel === "preview") setActivityPanel("explorer");
                    if (panel === "copilot") { setActivityPanel("copilot"); setCopilotOpen(true); }
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 border-b-2 px-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text ${mobilePanel === panel ? "border-accent text-ink" : "border-transparent text-muted"}`}
                >
                  <Icon className="size-4" aria-hidden="true" />{label}
                </button>
              ))}
            </nav>

            <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 lg:grid-cols-[44px_auto_4px_minmax(0,1fr)_4px_auto]">
              <nav aria-label="Activity bar" className="z-10 hidden flex-col items-center gap-1 border-r border-line bg-surface py-2 lg:flex">
                {([
                  ["explorer", Files, "Explorer"],
                  ["search", Search, "Cari"],
                  ["history", History, "Riwayat versi"],
                  ["copilot", Sparkles, "Copilot"],
                  ["settings", Settings, "Pengaturan"],
                ] as const).map(([panel, Icon, label]) => (
                  <button
                    key={panel}
                    type="button"
                    aria-label={label}
                    aria-pressed={activityPanel === panel}
                    title={label}
                    onClick={() => {
                      if (panel === "history") { setActivityPanel("history"); setHistoryOpen(true); return; }
                      if (panel === "copilot") {
                        if (activityPanel === "copilot") {
                          setCopilotOpen(false);
                          setActivityPanel("explorer");
                        } else {
                          setCopilotOpen(true);
                          setActivityPanel("copilot");
                        }
                        return;
                      }
                      setActivityPanel((current) => current === panel ? "none" : panel);
                    }}
                    className={`relative flex size-10 items-center justify-center rounded-[5px] transition-colors hover:bg-surface-2 ${activityPanel === panel ? "text-accent-text" : "text-muted"}`}
                  >
                    {activityPanel === panel ? <span className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-accent" /> : null}
                    <Icon className="size-5" aria-hidden="true" />
                  </button>
                ))}
              </nav>

              {(activityPanel === "explorer" || activityPanel === "search" || activityPanel === "settings") ? (
                <aside className={`min-h-0 w-full flex-col border-r border-line bg-surface ${mobilePanel === "files" && activityPanel === "explorer" ? "flex" : "hidden"} lg:col-start-2 ${activityPanel === "explorer" || activityPanel === "search" || activityPanel === "settings" ? "lg:flex" : "lg:hidden"} lg:w-[var(--explorer-width)]`} style={{ "--explorer-width": `${explorerWidth}px` } as React.CSSProperties}>
                  <div className="flex h-10 shrink-0 items-center justify-between border-b border-line px-3">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{activityPanel === "explorer" ? "Explorer" : activityPanel === "search" ? "Cari file" : "Pengaturan"}</span>
                    {activityPanel === "explorer" ? <span className="truncate text-[10px] text-muted">{site.subdomain}</span> : null}
                  </div>
                  {activityPanel === "explorer" ? (
                    <div className="min-h-0 flex-1 overflow-y-auto py-2">
                      <p className="mb-1 px-3 text-[9px] font-semibold uppercase tracking-wide text-muted">Berkas proyek</p>
                      {copilotFiles.map((file) => {
                        const Icon = file.key === "html" ? FileCode2 : file.key === "css" ? Palette : FileJson2;
                        return (
                          <button key={file.key} type="button" onClick={() => openFile(file.key)} className={`flex h-8 w-full items-center gap-2 px-3 text-left text-xs ${activeFile === file.key ? "bg-accent-soft text-ink" : "text-ink-soft hover:bg-surface-2"}`}>
                            <Icon className={`size-4 ${file.key === "html" ? "text-orange-400" : file.key === "css" ? "text-blue-400" : "text-yellow-500"}`} aria-hidden="true" />{file.filename}
                          </button>
                        );
                      })}
                    </div>
                  ) : activityPanel === "search" ? (
                    <div className="min-h-0 flex-1 overflow-y-auto p-3">
                      <label htmlFor="webku-file-search" className="sr-only">Cari di file</label>
                      <input id="webku-file-search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Cari teks…" className="w-full rounded border border-line bg-canvas px-2 py-1.5 text-xs outline-none focus:border-accent" />
                      <div className="mt-2 space-y-2">
                        {copilotFiles.filter((file) => !searchQuery || files[file.key].toLowerCase().includes(searchQuery.toLowerCase())).map((file) => {
                          const lines = files[file.key].split("\n").map((text, index) => ({ text, index })).filter(({ text }) => !searchQuery || text.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 12);
                          return <div key={file.key}><button type="button" onClick={() => openFile(file.key)} className="text-[10px] font-semibold text-accent-text">{file.filename}</button>{lines.map(({ text, index }) => <button key={index} type="button" onClick={() => openFile(file.key)} className="block w-full truncate text-left font-mono text-[9px] text-muted hover:text-ink">{index + 1}: {text}</button>)}</div>;
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 p-3">
                      <p className="text-xs leading-relaxed text-muted">Tampilan editor</p>
                      <div className="flex gap-2">
                        <Button size="sm" variant={isDark ? "secondary" : "ghost"} onClick={() => setIsDark(true)}>Gelap</Button>
                        <Button size="sm" variant={!isDark ? "secondary" : "ghost"} onClick={() => setIsDark(false)}>Terang</Button>
                      </div>
                    </div>
                  )}
                </aside>
              ) : null}
              {(activityPanel === "explorer" || activityPanel === "search" || activityPanel === "settings") ? (
                <button type="button" aria-label="Ubah lebar Explorer" onPointerDown={() => setResizeTarget("explorer")} className="hidden w-1 cursor-col-resize bg-transparent hover:bg-accent/50 lg:col-start-3 lg:block" />
              ) : null}

              <section className={`flex min-h-0 min-w-0 flex-col overflow-hidden bg-canvas ${mobilePanel === "copilot" || mobilePanel === "files" ? "hidden" : "flex"} lg:col-start-4`}>
                <div role="tablist" aria-label="Tab file terbuka" className="flex h-10 shrink-0 items-stretch overflow-x-auto border-b border-line bg-surface">
                  {openTabs.map((fileKey) => {
                    const file = copilotFiles.find((item) => item.key === fileKey)!;
                    return (
                      <div key={file.key} className={`group flex shrink-0 items-center border-r border-line ${activeFile === file.key ? "border-t-2 border-t-accent bg-canvas" : "text-muted"}`}>
                        <button type="button" role="tab" aria-selected={activeFile === file.key} onClick={() => setActiveFile(file.key)} className="flex h-full items-center gap-2 px-3 text-xs text-ink-soft">
                          {file.key === "html" ? <FileCode2 className="size-3.5 text-orange-400" /> : file.key === "css" ? <Palette className="size-3.5 text-blue-400" /> : <FileJson2 className="size-3.5 text-yellow-500" />}{file.filename}
                        </button>
                        <button type="button" aria-label={`Tutup ${file.filename}`} onClick={() => closeFile(file.key)} className="mr-1 rounded p-1 text-muted opacity-60 hover:bg-surface-2 hover:text-ink"><X className="size-3" /></button>
                      </div>
                    );
                  })}
                </div>
                <CodeWorkspace
                  key={site.id}
                  initialFiles={site.files}
                  controlledFiles={files}
                  onFilesChange={(next) => { setFiles(next); setDirty(true); }}
                  editorHeight="h-full"
                  fillHeight
                  ideMode
                  showToolbar={false}
                  showConsolePanel={consoleOpen}
                  activeFile={activeFile}
                  onActiveFileChange={setActiveFile}
                  mobileView={mobilePanel === "preview" ? "preview" : "code"}
                  editorTheme={isDark ? "dark" : "light"}
                  previewVisible={previewOpen}
                  onCursorPosition={setCursorPosition}
                  autoRunFiles={autoPreviewFiles}
                  className="min-h-0 min-w-0 flex-1 rounded-none border-0"
                />
                <div className="flex h-6 shrink-0 items-center justify-between border-t border-line bg-accent px-2 text-[10px] text-white">
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setConsoleOpen((open) => !open)} className="inline-flex items-center gap-1"><Terminal className="size-3" />Console</button>
                    <button type="button" onClick={() => setPreviewOpen((open) => !open)} className="hidden items-center gap-1 sm:inline-flex"><Globe2 className="size-3" />Preview</button>
                    <span>Ln {cursorPosition.line}, Col {cursorPosition.column}</span>
                  </div>
                  <div className="flex items-center gap-3"><span>{copilotFiles.find((file) => file.key === activeFile)?.label}</span><span>{busy === "save" ? "Menyimpan…" : dirty ? "Belum disimpan" : "Tersimpan"}</span></div>
                </div>
              </section>

              {copilotOpen ? <button type="button" aria-label="Ubah lebar Copilot" onPointerDown={() => setResizeTarget("copilot")} className="hidden w-1 cursor-col-resize bg-transparent hover:bg-accent/50 lg:col-start-5 lg:block" /> : null}
              <aside className={`min-h-0 w-full min-w-0 flex-col overflow-hidden border-l border-line bg-surface ${activityPanel === "copilot" && copilotOpen ? "flex" : "hidden"} lg:col-start-6 ${copilotOpen ? "lg:flex" : "lg:hidden"} lg:w-[var(--copilot-width)]`} style={{ "--copilot-width": `${copilotWidth}px` } as React.CSSProperties}>
                <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line px-3">
                    <Sparkles className="size-4 text-accent-text" aria-hidden="true" />
                    <div className="min-w-0"><h2 className="truncate text-xs font-semibold text-ink">Copilot</h2><p className="text-[9px] text-muted">{copilotConversationId ? "Percakapan berlanjut" : "Percakapan baru"}</p></div>
                    <Button variant="ghost" size="icon-sm" aria-label="Chat baru" title="Chat baru" onClick={startNewCopilotChat}><Plus /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Riwayat sesi Copilot" title="Riwayat sesi" onClick={() => void openCopilotHistory()}><History /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Tutup Copilot" title="Tutup Copilot" onClick={() => { setCopilotOpen(false); setActivityPanel("explorer"); setMobilePanel("code"); }}><PanelRightClose /></Button>
                  </div>
                  <div className="flex min-h-0 flex-1 flex-col">
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 [overflow-wrap:anywhere]">
                      {copilotMessages.length ? copilotMessages.map((message) => (
                        <div key={message.id} className={`mb-3 flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[95%] rounded-[7px] p-3 text-xs leading-relaxed [overflow-wrap:anywhere] ${message.role === "user" ? "bg-accent text-white" : "border border-line bg-canvas text-ink-soft [&>*+*]:mt-2"}`}>
                            {message.role === "user" ? <p className="whitespace-pre-wrap break-words">{message.content}</p> : message.content ? (
                              <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                                p: ({ children }) => <p className="whitespace-normal break-words [overflow-wrap:anywhere]">{children}</p>,
                                h1: ({ children }) => <h3 className="text-sm font-semibold text-ink">{children}</h3>,
                                h2: ({ children }) => <h3 className="text-[13px] font-semibold text-ink">{children}</h3>,
                                h3: ({ children }) => <h3 className="text-xs font-semibold text-ink">{children}</h3>,
                                ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
                                ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
                                li: ({ children }) => <li className="break-words [overflow-wrap:anywhere]">{children}</li>,
                                blockquote: ({ children }) => <blockquote className="border-l-2 border-accent/40 pl-3 text-muted">{children}</blockquote>,
                                a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer" className="break-all text-accent-text underline underline-offset-2">{children}</a>,
                                pre: ({ children }) => <pre className="my-2 max-w-full overflow-x-auto rounded-[5px] bg-code-bg p-3 font-mono text-[10px] leading-relaxed">{children}</pre>,
                                code: ({ children, className }) => <code className={className?.includes("language-") || String(children).includes("\n") ? "font-mono" : "rounded bg-surface-2 px-1 py-0.5 font-mono text-[10px] break-all"}>{children}</code>,
                              }}>{message.content}</ReactMarkdown>
                            ) : aiBusy ? <span className="inline-flex items-center gap-2 text-muted"><LoaderCircle className="size-3 animate-spin" />Menulis jawaban…</span> : null}
                          </div>
                        </div>
                      )) : <p className="rounded-[6px] border border-dashed border-line-strong p-3 text-xs leading-relaxed text-muted">Mulai percakapan atau minta Copilot mengubah kode yang dipilih.</p>}
                      {copilotPatch ? (
                        <section aria-label="Ringkasan perubahan file" className="mt-3 space-y-2">
                          <h3 className="text-xs font-semibold text-ink">Usulan perubahan</h3>
                          {copilotFiles.filter((file) => typeof copilotPatch[file.key] === "string").map((file) => {
                            const oldCode = copilotBaseFiles[file.key];
                            const newCode = copilotPatch[file.key] ?? oldCode;
                            const summary = summarizeFileChange(oldCode, newCode);
                            const expanded = expandedChanges.has(file.key);
                            return <article key={file.key} className="rounded border border-accent/20 p-2"><p className="text-xs font-semibold">{file.label} · {summary.details}</p><p className="mt-1 break-words font-mono text-[10px] [overflow-wrap:anywhere]">{summary.excerpt}</p><Button type="button" variant="ghost" size="sm" className="mt-1" aria-expanded={expanded} onClick={() => setExpandedChanges((current) => { const next = new Set(current); if (next.has(file.key)) next.delete(file.key); else next.add(file.key); return next; })}>{expanded ? "Tutup" : "Lihat perubahan"}</Button>{expanded ? <div className="mt-2 grid gap-2"><pre className="max-h-40 overflow-auto whitespace-pre rounded bg-code-bg p-2 font-mono text-[9px]">{oldCode}</pre><pre className="max-h-40 overflow-auto whitespace-pre rounded bg-code-bg p-2 font-mono text-[9px]">{newCode}</pre></div> : null}</article>;
                          })}
                        </section>
                      ) : null}
                    </div>
                    <div className="shrink-0 border-t border-line p-2">
                      <div className="mb-2 flex justify-end gap-1">
                        <Button type="button" variant="ghost" size="sm" disabled={!copilotPatch} onClick={cancelCopilotPatch}><X />Batalkan</Button>
                        {copilotUndoFiles ? <Button type="button" variant="secondary" size="sm" disabled={!copilotUndoAfter || !copilotFiles.every((file) => files[file.key] === copilotUndoAfter[file.key])} onClick={undoCopilotPatch}><Undo2 />Urungkan</Button> : null}
                        <Button type="button" size="sm" disabled={!copilotPatch || aiBusy} onClick={applyCopilotPatch}><Check />Terapkan</Button>
                      </div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="inline-flex rounded-[5px] border border-line bg-canvas p-0.5" role="group" aria-label="Mode Copilot">
                          <button type="button" aria-pressed={copilotMode === "ask"} onClick={() => setCopilotMode("ask")} className={`rounded px-2.5 py-1 text-[10px] ${copilotMode === "ask" ? "bg-accent text-white" : "text-muted hover:text-ink"}`}>Tanya</button>
                          <button type="button" aria-pressed={copilotMode === "edit"} onClick={() => setCopilotMode("edit")} className={`rounded px-2.5 py-1 text-[10px] ${copilotMode === "edit" ? "bg-accent text-white" : "text-muted hover:text-ink"}`}>Edit</button>
                        </div>
                        <span className="text-[9px] text-muted">{aiRemaining === null ? "Kuota: —" : `Sisa kuota AI: ${aiRemaining}`}</span>
                      </div>
                      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[9px] text-muted">Konteks:</span>
                        {copilotFiles.map((file) => (
                          <label key={file.key} className="inline-flex items-center gap-1 text-[9px] text-ink-soft">
                            <input type="checkbox" checked={contextFiles.includes(file.key)} onChange={(event) => setContextFiles((current) => event.target.checked ? [...current, file.key] : current.filter((key) => key !== file.key))} className="accent-accent" />{file.label}
                          </label>
                        ))}
                      </div>
                      <form onSubmit={askCopilot}>
                        <label htmlFor="webku-copilot-prompt" className="sr-only">Instruksi untuk Copilot</label>
                        <textarea id="webku-copilot-prompt" value={copilotPrompt} onChange={(event) => setCopilotPrompt(event.target.value)} maxLength={3400} rows={3} placeholder={copilotMode === "edit" ? "Contoh: rapikan navbar agar responsif…" : "Tanyakan HTML, CSS, atau JavaScript…"} className="max-h-28 min-h-16 w-full resize-y rounded-[6px] border border-line bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-accent" />
                        <div className="mt-2 flex items-center justify-between gap-2"><span className="text-[9px] text-muted">{contextFiles.length} file sebagai konteks</span><Button type="submit" size="sm" disabled={aiBusy || !copilotPrompt.trim() || aiRemaining === 0}>{aiBusy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}{aiBusy ? "Mengerjakan…" : copilotMode === "edit" ? "Minta edit" : "Kirim"}</Button></div>
                      </form>
                    </div>
                  </div>
                </section>
              </aside>
            </div>
            <footer className="hidden shrink-0 items-center justify-between gap-3 border-t border-line px-3 py-1.5 text-[10px] text-muted sm:px-4 lg:flex">
              <span className="truncate">{site.status === "published" ? <><span className={dirty ? "text-highlight" : "text-ok"}>{dirty ? "Belum dipublikasikan" : "Website online"}</span> · {site.subdomain}.learncode.web.id</> : site.last_error && site.status === "error" ? site.last_error : "Preview tersandbox · Kode baru dikirim ke Vercel saat Publish"}</span>
              <div className="flex shrink-0 items-center gap-3">
                <Link href={`/webku/report/${site.id}`} className="hidden underline underline-offset-2 hover:text-ink sm:inline">Laporkan</Link>
                <Link href="/webku/docs" className="underline underline-offset-2 hover:text-ink">Dokumentasi</Link>
              </div>
            </footer>
          </div>

          <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Riwayat versi</DialogTitle>
                <DialogDescription>Sepuluh snapshot terakhir disimpan di browser ini. Pulihkan versi untuk memuatnya sebagai draf—tidak akan langsung dipublikasikan.</DialogDescription>
              </DialogHeader>
              {versionHistory.length === 0 ? (
                <p className="rounded-[6px] border border-dashed border-line-strong bg-canvas p-5 text-center text-sm text-muted">Belum ada versi. Snapshot dibuat otomatis sebelum perubahan Copilot diterapkan dan sebelum draf disimpan.</p>
              ) : (
                <ol className="max-h-[min(60dvh,32rem)] space-y-2 overflow-y-auto pr-1">
                  {versionHistory.map((snapshot) => (
                    <li key={snapshot.id} className="flex items-center justify-between gap-3 rounded-[6px] border border-line bg-canvas p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{snapshot.label}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">{snapshot.title} · {new Date(snapshot.createdAt).toLocaleString("id-ID")}</p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => restoreVersion(snapshot)}>Pulihkan</Button>
                    </li>
                  ))}
                </ol>
              )}
              <p className="text-[10px] leading-relaxed text-muted">Riwayat hanya tersimpan di browser dan perangkat ini. Simpan draf ke akunmu agar perubahan ikut tersimpan di server.</p>
            </DialogContent>
          </Dialog>

          <Dialog open={sessionHistoryOpen} onOpenChange={setSessionHistoryOpen}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Riwayat sesi Copilot</DialogTitle>
                <DialogDescription>Percakapan sebelumnya disimpan pada riwayat AI akunmu.</DialogDescription>
              </DialogHeader>
              {chatSessions.length ? (
                <ul className="max-h-[min(60dvh,28rem)] space-y-2 overflow-y-auto">
                  {chatSessions.map((session) => (
                    <li key={session.id}>
                      <button type="button" onClick={() => void openCopilotSession(session)} className="w-full rounded-[6px] border border-line bg-canvas p-3 text-left transition-colors hover:border-accent">
                        <span className="block truncate text-sm font-medium text-ink">{session.title}</span>
                        <span className="mt-1 block text-[10px] text-muted">{new Date(session.updated_at).toLocaleString("id-ID")}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="rounded border border-dashed border-line p-5 text-center text-xs text-muted">Belum ada sesi Copilot sebelumnya.</p>}
            </DialogContent>
          </Dialog>
        </>
      ) : null}
    </div>
  );
}
