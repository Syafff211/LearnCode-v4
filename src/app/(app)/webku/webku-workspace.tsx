"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleHelp,
  Code2,
  Crown,
  Download,
  ExternalLink,
  Files,
  FileCode2,
  FileJson2,
  Globe2,
  Link2Off,
  LayoutTemplate,
  LoaderCircle,
  Lock,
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
  QrCode,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Undo2,
  Unplug,
  X,
} from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { unzipSync } from "fflate";

import { CodeWorkspace } from "@/components/playground/code-workspace";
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
import { fromWebkuEditorFiles, normalizeWebkuPath, toWebkuEditorFiles, WEBKU_PROJECT_FORMAT } from "@/lib/webku-project";
import { WEBKU_TEMPLATE_CATALOG, type WebkuTemplateId } from "@/lib/webku-template-catalog";
import { consumeWebkuAiStream } from "@/lib/webku-copilot-stream";

type WebkuEditorFiles = PlaygroundFiles & Record<string, string>;
type Site = {
  id: string;
  subdomain: string;
  title: string;
  files: WebkuEditorFiles;
  vercel_project_id: string | null;
  status: "draft" | "deploying" | "published" | "disabled" | "error";
  deployment_url: string | null;
  last_error: string | null;
  published_at: string | null;
  analytics_enabled: boolean;
  watermark_enabled: boolean;
};
type Connection = { connected: boolean; username: string | null };
type WebkuEntitlement = { plan: string; planName: string; badge: string | null; limits: { webSlots: number; dailyAiQuota: number; versionLimit: number; webkuVisitorStats: boolean }; usedSlots: number; aiReviewAvailable: boolean };
type WebkuStats = { totalViews30Days: number; daily: Array<{ date: string; views: number }>; tracking: boolean };
type EnvVariable = { id: string | null; key: string; type: string; target: string[]; gitBranch: string | null };
type VersionSnapshot = {
  id: string;
  createdAt: string;
  label: string;
  title: string;
  files: WebkuEditorFiles;
};
type MobilePanel = "files" | "code" | "preview" | "copilot" | "settings";
type CopilotMessage = { id: string; role: "user" | "assistant"; content: string };
type ChatSessionSummary = { id: string; title: string; updated_at: string };
type ActivityPanel = "none" | "explorer" | "search" | "history" | "copilot" | "settings";
type FilePatch = Record<string, string>;

type CopilotFile = { key: string; filename: string; label: string };

const copilotFiles: CopilotFile[] = [
  { key: "html", filename: "index.html", label: "HTML" },
  { key: "css", filename: "styles.css", label: "CSS" },
  { key: "js", filename: "script.js", label: "JavaScript" },
];

const defaults: WebkuEditorFiles = {
  html: '<!doctype html>\n<html lang="id">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>WebKu</title>\n</head>\n<body>\n  <main>\n    <h1>Halo, WebKu!</h1>\n    <p>Website pertamaku dengan LearnCode.</p>\n  </main>\n</body>\n</html>',
  css: "body { font-family: system-ui, sans-serif; padding: 2rem; color: #1c3026; }\nmain { max-width: 48rem; margin: 3rem auto; }",
  js: 'console.log("WebKu siap!");',
};
function starterFiles(template: "static" | "nextjs"): WebkuEditorFiles {
  if (template === "static") return { ...defaults };
  return {
    html: "", css: "", js: "",
    "package.json": JSON.stringify({ name: "webku-fullstack", private: true, scripts: { dev: "next dev", build: "next build", start: "next start" }, dependencies: { next: "16.4.2", react: "19.3.1", "react-dom": "19.3.1" }, devDependencies: { "@types/node": "^22.0.0", "@types/react": "^19.0.0", "@types/react-dom": "^19.0.0", typescript: "^5.0.0" } }, null, 2),
    "app/layout.tsx": 'import "./globals.css";\n\nexport const metadata = { title: "Website WebKu", description: "Project full-stack dari WebKu" };\n\nexport default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {\n  return <html lang="id"><body>{children}</body></html>;\n}',
    "app/page.tsx": 'export default function Home() {\n  return (\n    <main className="page">\n      <p className="eyebrow">WebKu · Next.js</p>\n      <h1>Project full-stack kamu</h1>\n      <p>Edit app/page.tsx untuk membangun halaman. Endpoint contoh tersedia di /api/hello.</p>\n      <a href="/api/hello">Coba API backend</a>\n    </main>\n  );\n}',
    "app/globals.css": ':root { color-scheme: light; font-family: system-ui, sans-serif; color: #1c3026; background: #f6f5ef; }\n* { box-sizing: border-box; }\nbody { margin: 0; }\n.page { width: min(100% - 2rem, 48rem); margin: 12vh auto; }\nh1 { font-size: clamp(2.5rem, 8vw, 5rem); line-height: 1; letter-spacing: -.05em; }\n.eyebrow { text-transform: uppercase; letter-spacing: .14em; font-size: .75rem; }\na { color: #176b4c; }',
    "app/api/hello/route.ts": 'export async function GET() {\n  return Response.json({ message: "Halo dari API server WebKu!", time: new Date().toISOString() });\n}',
    ".env.example": "# Tambahkan nilai rahasia dari Pengaturan > Environment Vercel.\n# DATABASE_URL=\n",
  };
}

const coreEditorKeys = new Set(["html", "css", "js"]);
const coreProjectPaths: Record<string, string> = { html: "index.html", css: "styles.css", js: "script.js" };
function editorKeyForPath(path: string) {
  return path === "index.html" ? "html" : path === "styles.css" ? "css" : path === "script.js" ? "js" : path;
}
function pathForEditorKey(key: string) { return coreProjectPaths[key] ?? key; }
function projectFileEntries(files: WebkuEditorFiles): CopilotFile[] {
  const core = copilotFiles;
  const extra = Object.keys(files).filter((key) => !coreEditorKeys.has(key)).sort().map((path) => ({
    key: path,
    filename: path,
    label: path.split("/").at(-1) ?? path,
  }));
  return [...core, ...extra];
}
function toProjectPayload(files: WebkuEditorFiles) {
  const projectFiles: Record<string, string> = {};
  for (const [key, value] of Object.entries(files)) {
    if (coreEditorKeys.has(key) && !value.length) continue;
    projectFiles[pathForEditorKey(key)] = value;
  }
  return { format: WEBKU_PROJECT_FORMAT, files: projectFiles };
}
function mimeTypeForFile(path: string) {
  return ({ png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", ico: "image/x-icon", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", pdf: "application/pdf" } as Record<string, string>)[path.split(".").at(-1)?.toLowerCase() ?? ""] ?? "application/octet-stream";
}
function encodeBase64(bytes: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}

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
  const languageToFile: Record<string, string> = { html: "index.html", css: "styles.css", js: "script.js", javascript: "script.js" };
  const pattern = /```([a-zA-Z0-9.+_-]+)(?:[: \t]+([^\s\r\n]+))?[ \t]*\r?\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let answer = text;
  while ((match = pattern.exec(text)) !== null) {
    const language = match[1]!.toLowerCase();
    const requestedPath = match[2] ?? languageToFile[language];
    const normalizedPath = requestedPath ? normalizeWebkuPath(requestedPath) : null;
    if (!normalizedPath) continue;
    const key = editorKeyForPath(normalizedPath);
    patch[key] = match[3]!.replace(/^\r?\n|\r?\n$/g, "");
    answer = answer.replace(match[0], `Usulan perubahan disiapkan untuk ${normalizedPath}.`);
  }
  return { answer: answer.trim(), patch: Object.keys(patch).length ? patch : null };
}


type CopilotFileProgress = { filename: string; complete: boolean };
function copilotFileProgress(text: string): CopilotFileProgress[] {
  const files: CopilotFileProgress[] = [];
  const aliases: Record<string, string> = { html: "index.html", css: "styles.css", js: "script.js", javascript: "script.js" };
  const pattern = /```([^\n`]*)\n([\s\S]*?)(```|$)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const tokens = match[1]!.trim().split(/\s+/).filter(Boolean);
    const path = tokens.find((token) => token.includes("/") || /\.[a-z0-9]+$/i.test(token));
    const filename = path ?? aliases[tokens[0]?.toLowerCase() ?? ""] ?? (tokens[0] ? `Blok ${tokens[0]}` : "Blok kode");
    if (!files.some((file) => file.filename === filename)) files.push({ filename, complete: match[3] === "```" });
  }
  return files;
}

function changedLineRange(before: string, after: string): { start: number; end: number } {
  const oldLines = before.split("\n");
  const newLines = after.split("\n");
  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) prefix++;
  let suffix = 0;
  while (suffix < oldLines.length - prefix && suffix < newLines.length - prefix && oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]) suffix++;
  const start = Math.max(1, prefix + 1);
  return { start, end: Math.max(start, newLines.length - suffix) };
}

function hasTrackableWebkuPages(project: WebkuEditorFiles) {
  return Boolean(project.html.trim() || project["app/layout.tsx"] || project["src/app/layout.tsx"]);
}

function mapVersionRows(value: unknown): VersionSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row): VersionSnapshot[] => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    const files = toWebkuEditorFiles(item.files);
    if (typeof item.id !== "string" || typeof item.label !== "string" || typeof item.title !== "string" || typeof item.created_at !== "string" || !files) return [];
    return [{ id: item.id, label: item.label, title: item.title, createdAt: item.created_at, files }];
  });
}

export function WebkuWorkspace({ initialStatus }: { initialStatus?: string }) {
  const setImmersiveShell = useImmersiveShell();
  const workspaceRef = React.useRef<HTMLDivElement | null>(null);
  const zipUploadRef = React.useRef<HTMLInputElement | null>(null);
  const copilotStreamRef = React.useRef<AbortController | null>(null);
  const copilotMessagesEndRef = React.useRef<HTMLDivElement | null>(null);
  const [copilotStartedAt, setCopilotStartedAt] = React.useState<number | null>(null);
  const [copilotElapsedSeconds, setCopilotElapsedSeconds] = React.useState(0);
  const [highlightedChange, setHighlightedChange] = React.useState<{ file: string; start: number; end: number } | null>(null);
  const [sites, setSites] = React.useState<Site[]>([]);
  const [connection, setConnection] = React.useState<Connection>({ connected: false, username: null });
  const [webkuEntitlement, setWebkuEntitlement] = React.useState<WebkuEntitlement | null>(null);
  const [webkuStats, setWebkuStats] = React.useState<WebkuStats | null>(null);
  const [webkuStatsLoading, setWebkuStatsLoading] = React.useState(false);
  const [envVariables, setEnvVariables] = React.useState<EnvVariable[]>([]);
  const [envKey, setEnvKey] = React.useState("");
  const [envValue, setEnvValue] = React.useState("");
  const [envTargets, setEnvTargets] = React.useState<Array<"production" | "preview" | "development">>(["production"]);
  const [envLoading, setEnvLoading] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const selectedIdRef = React.useRef<string | null>(null);
  const [view, setView] = React.useState<"list" | "editor">("list");
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [busy, setBusy] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);
  const [subdomain, setSubdomain] = React.useState("");
  const [newSiteTitle, setNewSiteTitle] = React.useState("");
  const [newSiteTemplate, setNewSiteTemplate] = React.useState<"static" | "nextjs">("static");
  const [title, setTitle] = React.useState("");
  const [files, setFiles] = React.useState<WebkuEditorFiles>(defaults);
  const [copilotPrompt, setCopilotPrompt] = React.useState("");
  const [copilotMessages, setCopilotMessages] = React.useState<CopilotMessage[]>([]);
  const [copilotConversationId, setCopilotConversationId] = React.useState<string | null>(null);
  const [copilotMode, setCopilotMode] = React.useState<"ask" | "edit">("ask");
  const [contextFiles, setContextFiles] = React.useState<string[]>(["html", "css", "js"]);
  const [aiRemaining, setAiRemaining] = React.useState<number | null>(null);
  const [chatSessions, setChatSessions] = React.useState<ChatSessionSummary[]>([]);
  const [sessionHistoryOpen, setSessionHistoryOpen] = React.useState(false);
  const [copilotPatch, setCopilotPatch] = React.useState<FilePatch | null>(null);
  const [copilotBaseFiles, setCopilotBaseFiles] = React.useState<WebkuEditorFiles>(defaults);
  const [copilotUndoFiles, setCopilotUndoFiles] = React.useState<WebkuEditorFiles | null>(null);
  const [copilotUndoAfter, setCopilotUndoAfter] = React.useState<WebkuEditorFiles | null>(null);
  const [autoPreviewFiles, setAutoPreviewFiles] = React.useState<WebkuEditorFiles | null>(null);
  const [expandedChanges, setExpandedChanges] = React.useState<Set<string>>(() => new Set());
  const [aiBusy, setAiBusy] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [copilotOpen, setCopilotOpen] = React.useState(true);
  const [mobilePanel, setMobilePanel] = React.useState<MobilePanel>("code");
  const [activityPanel, setActivityPanel] = React.useState<ActivityPanel>("explorer");
  const [openTabs, setOpenTabs] = React.useState<string[]>(["html"]);
  const [activeFile, setActiveFile] = React.useState<string>("html");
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
  const [templatesOpen, setTemplatesOpen] = React.useState(false);
  const [versionHistory, setVersionHistory] = React.useState<VersionSnapshot[]>([]);
  const [versionLimit, setVersionLimit] = React.useState(3);
  const versionHistoryRef = React.useRef<VersionSnapshot[]>([]);
  const site = sites.find((item) => item.id === selectedId) ?? null;
  const currentSiteId = site?.id;
  const highlightedLineRange = React.useMemo(() => highlightedChange ? { start: highlightedChange.start, end: highlightedChange.end } : null, [highlightedChange]);

  React.useEffect(() => {
    setImmersiveShell(view === "editor");
    return () => setImmersiveShell(false);
  }, [setImmersiveShell, view]);

  React.useEffect(() => () => copilotStreamRef.current?.abort(), []);

  React.useEffect(() => {
    if (!aiBusy || copilotStartedAt === null) return;
    const updateElapsed = () => setCopilotElapsedSeconds(Math.floor((Date.now() - copilotStartedAt) / 1000));
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 250);
    return () => window.clearInterval(timer);
  }, [aiBusy, copilotStartedAt]);

  React.useEffect(() => {
    if (aiBusy && copilotMessagesEndRef.current) copilotMessagesEndRef.current.scrollTop = copilotMessagesEndRef.current.scrollHeight;
  }, [aiBusy, copilotMessages]);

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
    const data = await response.json() as { sites: Site[]; vercel: Connection; entitlement: WebkuEntitlement };
    setLoadError("");
    setSites(data.sites);
    setConnection(data.vercel);
    setWebkuEntitlement(data.entitlement);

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
    if (selectedIdRef.current !== item.id) copilotStreamRef.current?.abort();
    selectedIdRef.current = item.id;
    setHighlightedChange(null);
    setWebkuStats(null);
    setSelectedId(item.id);
    setFiles(item.files);
    setTitle(item.title);
    setEnvVariables([]);
    setEnvKey("");
    setEnvValue("");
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
    versionHistoryRef.current = [];
    setVersionHistory([]);
    void loadVersionHistory(item.id);
    setHistoryOpen(false);
    setMobilePanel("code");
    setActivityPanel("explorer");
    setOpenTabs(["html"]);
    setActiveFile("html");
    setView("editor");
  }

  async function loadVersionHistory(siteId: string) {
    try {
      const response = await fetch(`/api/webku/sites/${siteId}/versions`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json() as { versions: unknown[]; limit: number };
      if (selectedIdRef.current !== siteId) return;
      const versions = mapVersionRows(data.versions);
      versionHistoryRef.current = versions;
      setVersionHistory(versions);
      setVersionLimit(data.limit);
    } catch (error) {
      if (selectedIdRef.current === siteId) toast.error(error instanceof Error ? error.message : "Riwayat versi belum bisa dimuat.");
    }
  }

  async function recordVersion(label: string, snapshotFiles: WebkuEditorFiles = files, snapshotTitle = title): Promise<boolean> {
    if (!site) return false;
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, title: snapshotTitle, files: toProjectPayload(snapshotFiles) }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json() as { versions: unknown[]; limit: number };
      if (selectedIdRef.current !== site.id) return false;
      const versions = mapVersionRows(data.versions);
      versionHistoryRef.current = versions;
      setVersionHistory(versions);
      setVersionLimit(data.limit);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Snapshot belum tersimpan di server.");
      return false;
    }
  }

  async function restoreVersion(snapshot: VersionSnapshot) {
    await recordVersion("Sebelum memulihkan versi");
    setTitle(snapshot.title);
    setFiles({ ...snapshot.files });
    setDirty(true);
    setCopilotPatch(null);
    setHistoryOpen(false);
    toast.success(`Versi “${snapshot.label}” dipulihkan ke editor. Simpan atau publish untuk menerapkannya.`);
  }

  function openFile(file: string) {
    setOpenTabs((current) => current.includes(file) ? current : [...current, file]);
    setActiveFile(file);
    setMobilePanel("code");
    setActivityPanel("explorer");
  }

  function closeFile(file: string) {
    const next = openTabs.filter((item) => item !== file);
    if (activeFile === file && next.length) setActiveFile(next[next.length - 1]!);
    if (!next.length) {
      setOpenTabs(["html"]);
      setActiveFile("html");
    } else {
      setOpenTabs(next);
    }
  }

  function addProjectFile() {
    const requested = window.prompt("Nama file (contoh: app/page.tsx, package.json, public/logo.svg)");
    if (!requested) return;
    const path = normalizeWebkuPath(requested);
    if (!path) { toast.error("Path file tidak valid atau termasuk file yang diblokir."); return; }
    const key = editorKeyForPath(path);
    if (Object.hasOwn(files, key)) { toast.error("File dengan path itu sudah ada."); openFile(key); return; }
    const next = { ...files, [key]: "" };
    setFiles(next);
    setDirty(true);
    openFile(key);
  }

  function removeProjectFile(path: string) {
    const key = editorKeyForPath(path);
    if (coreEditorKeys.has(key)) { toast.error("File utama tidak dapat dihapus, tetapi isinya bisa dikosongkan."); return; }
    if (!window.confirm(`Hapus ${path} dari project?`)) return;
    const next = { ...files };
    delete next[key];
    setFiles(next);
    setOpenTabs((current) => current.filter((item) => item !== key));
    if (activeFile === key) setActiveFile("html");
    setDirty(true);
  }

  async function importProjectZip(event: React.ChangeEvent<HTMLInputElement>) {
    const archive = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!archive) return;
    try {
      if (archive.size > 12_000_000) throw new Error("ZIP terlalu besar. Batas ukuran arsip adalah 12 MB.");
      let expandedBytes = 0;
      let acceptedFiles = 0;
      let rejectedEntries = 0;
      let exceededLimits = false;
      const unzipped = unzipSync(new Uint8Array(await archive.arrayBuffer()), { filter: (entry) => {
        if (entry.name.endsWith("/")) return false;
        if (entry.name.startsWith("__MACOSX/") || entry.name.split("/").some((part) => part.toLowerCase() === "node_modules") || !normalizeWebkuPath(entry.name)) { rejectedEntries += 1; return false; }
        const size = entry.originalSize ?? 0;
        if (acceptedFiles >= 100 || size > 1_000_000 || expandedBytes + size > 2_500_000) { exceededLimits = true; return false; }
        acceptedFiles += 1;
        expandedBytes += size;
        return true;
      } });
      if (exceededLimits) throw new Error("ZIP melebihi batas project: maksimal 100 file, 1 MB per file, 2,5 MB total.");
      const archivePaths = Object.keys(unzipped).filter((path) => !path.endsWith("/") && !path.startsWith("__MACOSX/"));
      const firstParts = archivePaths.map((path) => path.split("/")[0]);
      const rootPrefix = firstParts.length && firstParts.every((part) => part === firstParts[0]) && archivePaths.every((path) => path.includes("/")) ? `${firstParts[0]}/` : "";
      const imported: Record<string, string> = {};
      let skipped = rejectedEntries;
      for (const archivePath of archivePaths) {
        const rawPath = rootPrefix ? archivePath.slice(rootPrefix.length) : archivePath;
        const path = normalizeWebkuPath(rawPath);
        const bytes = unzipped[archivePath];
        if (!path || !bytes || path.split("/").some((part) => part.toLowerCase() === "node_modules")) { skipped += 1; continue; }
        let content: string;
        try {
          content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        } catch {
          content = `data:${mimeTypeForFile(path)};base64,${encodeBase64(bytes)}`;
        }
        imported[editorKeyForPath(path)] = content;
      }
      const next: WebkuEditorFiles = { html: "", css: "", js: "", ...imported };
      if (!next.html && !next["package.json"] && !next["vercel.json"]) throw new Error("ZIP harus memiliki index.html, package.json, atau vercel.json.");
      if (!fromWebkuEditorFiles(next)) throw new Error("Project melebihi batas: maksimal 100 file, 1 MB per file, dan 2,5 MB total.");
      if (!window.confirm("Impor ZIP akan mengganti isi file project saat ini. Lanjutkan?")) return;
      await recordVersion("Sebelum impor ZIP");
      setFiles(next);
      setOpenTabs(["html"]);
      setActiveFile("html");
      setDirty(true);
      if (skipped) toast.message(`${skipped} file dilewati karena path diblokir atau tidak didukung.`);
      else toast.success(`${Object.keys(imported).length} file diimpor dari ZIP.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ZIP tidak bisa dibaca.");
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
      let createdSite = result.site;
      if (newSiteTemplate === "nextjs") {
        const projectFiles = starterFiles("nextjs");
        const saveResponse = await fetch(`/api/webku/sites/${result.site.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ files: toProjectPayload(projectFiles) }),
        });
        if (!saveResponse.ok) throw new Error(await readError(saveResponse));
        createdSite = { ...result.site, files: projectFiles };
      }
      await refresh();
      selectSite(createdSite);
      setSubdomain("");
      setNewSiteTitle("");
      setNewSiteTemplate("static");
      setShowCreate(false);
      toast.success(newSiteTemplate === "nextjs" ? "Project Next.js full-stack dibuat. Edit, simpan, lalu publish lewat Vercel." : "Website dibuat sebagai draf. Yuk mulai edit kodenya.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Website belum bisa dibuat.");
    } finally {
      setBusy("");
    }
  }

  function runProjectPreview() {
    const hasRemoteRuntime = Boolean(files["package.json"] || files["vercel.json"]);
    if (hasRemoteRuntime) {
      if (dirty) { toast.message("Simpan dan publish perubahan dulu untuk melihat hasil build di Vercel."); return; }
      if (site?.status === "published" && site.deployment_url) {
        window.open(site.deployment_url, "_blank", "noopener,noreferrer");
        return;
      }
      toast.message("Build framework dan backend berjalan di Vercel saat publish. Preview sandbox hanya menjalankan HTML/CSS/JavaScript dasar.");
      return;
    }
    setAutoPreviewFiles({ ...files });
  }

  async function saveSite() {
    if (!site) return;
    if (dirty) await recordVersion("Sebelum simpan");
    setBusy("save");
    try {
      const response = await fetch(`/api/webku/sites/${site.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, files: toProjectPayload(files) }),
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
        await recordVersion("Sebelum publish");
        const saveResponse = await fetch(`/api/webku/sites/${site.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, files: toProjectPayload(files) }),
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

  async function loadEnvironmentVariables() {
    if (!site?.vercel_project_id) { setEnvVariables([]); return; }
    setEnvLoading(true);
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/env`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { variables: EnvVariable[] };
      if (selectedIdRef.current === site.id) setEnvVariables(result.variables);
    } catch (error) {
      if (selectedIdRef.current === site.id) toast.error(error instanceof Error ? error.message : "Environment variables belum bisa dimuat.");
    } finally {
      if (selectedIdRef.current === site.id) setEnvLoading(false);
    }
  }

  async function applyWebkuTemplate(templateId: WebkuTemplateId) {
    if (!site || !webkuEntitlement || webkuEntitlement.plan === "free") return;
    if (!window.confirm("Template akan mengganti kode yang sedang ada di editor. Versi draf saat ini akan disimpan di riwayat terlebih dahulu. Lanjutkan?")) return;
    const snapshotSaved = await recordVersion("Sebelum mengganti template", files, title);
    if (!snapshotSaved) return;
    setBusy("template");
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/template`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json() as { files: WebkuEditorFiles };
      if (selectedIdRef.current !== site.id) return;
      setFiles(data.files);
      setDirty(true);
      setOpenTabs(["html"]);
      setActiveFile("html");
      setCopilotPatch(null);
      setTemplatesOpen(false);
      toast.success("Template dimuat ke editor. Simpan atau publish untuk menerapkan situs.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Template belum dapat diterapkan.");
    } finally {
      setBusy("");
    }
  }

  async function toggleWatermark() {
    if (!site || !webkuEntitlement || webkuEntitlement.plan === "free") return;
    const enabled = !site.watermark_enabled;
    setBusy("watermark");
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/watermark`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json() as { watermarkEnabled: boolean };
      setSites((current) => current.map((item) => item.id === site.id ? { ...item, watermark_enabled: data.watermarkEnabled } : item));
      toast.success(data.watermarkEnabled ? "Watermark aktif saat publish berikutnya." : "Watermark dimatikan saat publish berikutnya.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Preferensi watermark belum tersimpan.");
    } finally {
      setBusy("");
    }
  }

  async function downloadSiteAsset(path: "download" | "qr", fallbackName: string) {
    if (!site) return;
    setBusy(path);
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/${path}`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const asset = await response.blob();
      const url = URL.createObjectURL(asset);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fallbackName;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "File belum dapat diunduh.");
    } finally {
      setBusy("");
    }
  }

  async function downloadSiteZip() {
    if (site) await downloadSiteAsset("download", `${site.subdomain}.zip`);
  }

  async function downloadSiteQr() {
    if (site) await downloadSiteAsset("qr", `${site.subdomain}-qr.png`);
  }

  async function loadWebkuStats() {
    if (!site || !webkuEntitlement?.limits.webkuVisitorStats || !site.analytics_enabled) return;
    setWebkuStatsLoading(true);
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/stats`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const stats = await response.json() as WebkuStats;
      if (selectedIdRef.current === site.id) setWebkuStats(stats);
    } catch (error) {
      if (selectedIdRef.current === site.id) toast.error(error instanceof Error ? error.message : "Statistik WebKu belum bisa dimuat.");
    } finally {
      if (selectedIdRef.current === site.id) setWebkuStatsLoading(false);
    }
  }

  async function saveEnvironmentVariable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!site) return;
    setBusy("env");
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/env`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: envKey, value: envValue, target: envTargets }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setEnvKey("");
      setEnvValue("");
      await loadEnvironmentVariables();
      toast.success("Environment variable disimpan di Vercel. Publish ulang untuk menerapkannya ke deployment.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Environment variable belum tersimpan.");
    } finally {
      setBusy("");
    }
  }

  async function removeEnvironmentVariable(variable: EnvVariable) {
    if (!site || !variable.id || !window.confirm(`Hapus ${variable.key} dari project Vercel?`)) return;
    setBusy(`env-${variable.id}`);
    try {
      const response = await fetch(`/api/webku/sites/${site.id}/env`, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ envId: variable.id }),
      });
      if (!response.ok) throw new Error(await readError(response));
      await loadEnvironmentVariables();
      toast.success(`${variable.key} dihapus dari Vercel.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Environment variable belum terhapus.");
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
    copilotStreamRef.current?.abort();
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

  async function requestCopilot(question: string, requestedMode?: "ask" | "edit", codeReview = false) {
    if (!question || aiBusy || (codeReview && !site)) return;
    const assistantId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const mode = requestedMode ?? copilotMode;
    const controller = new AbortController();
    copilotStreamRef.current = controller;
    setCopilotMessages((current) => [...current, { id: `user-${assistantId}`, role: "user", content: question }, { id: assistantId, role: "assistant", content: "" }]);
    setAiBusy(true);
    setCopilotStartedAt(Date.now());
    setCopilotElapsedSeconds(0);
    setCopilotPatch(null);
    setCopilotBaseFiles({ ...files });
    setExpandedChanges(new Set());
    try {
      const code = projectFileEntries(files).filter((file) => (codeReview || contextFiles.includes(file.key)) && !files[file.key]?.startsWith("data:")).map((file) => `${file.filename}:\n${files[file.key] ?? ""}`).join("\n\n").slice(0, 7900);
      const behavior = mode === "edit"
        ? "Jika diminta mengubah kode, ringkas perubahan lalu berikan isi LENGKAP setiap file yang berubah dalam fenced code block. Untuk index.html/styles.css/script.js gunakan label html/css/javascript; untuk file lain tulis bahasa lalu path, contoh ```tsx app/page.tsx``` atau ```json package.json```. Jangan tulis ulang file yang tidak berubah."
        : "Jawab sebagai percakapan tanya jawab. Gunakan markdown bila membantu; berikan kode hanya jika pengguna meminta contoh.";
      const message = `${question}\n\nKamu adalah Copilot editor WebKu. Jawab dalam bahasa Indonesia secara ringkas dan jelas. ${behavior}`;
      const response = await fetch(codeReview ? `/api/webku/sites/${site!.id}/review` : "/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(codeReview
          ? { code, conversationId: copilotConversationId ?? undefined }
          : { action: "free_chat", message, code, codeLanguage: "html", language: "id", conversationId: copilotConversationId ?? undefined }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(await readError(response));
      if (!response.body) throw new Error("Respons AI kosong.");
      const output = await consumeWebkuAiStream(response.body, {
        onStart: (item) => {
          if (item.conversationId) setCopilotConversationId(item.conversationId);
          if (typeof item.remaining === "number") setAiRemaining(item.remaining);
        },
        onDelta: (text) => {
          setCopilotMessages((current) => current.map((messageItem) => messageItem.id === assistantId ? { ...messageItem, content: messageItem.content + text } : messageItem));
        },
      }, controller.signal);
      const parsed = parseCopilotPatch(output);
      const answer = output.trim();
      setCopilotMessages((current) => current.map((messageItem) => messageItem.id === assistantId ? { ...messageItem, content: answer } : messageItem));
      setCopilotPatch(mode === "edit" ? parsed.patch : null);
      if (!output.trim()) throw new Error("AI belum memberikan jawaban. Coba lagi.");
      setCopilotPrompt("");
    } catch (error) {
      if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
        setCopilotMessages((current) => current.map((messageItem) => messageItem.id === assistantId ? { ...messageItem, content: "Permintaan dihentikan. Kode belum diubah." } : messageItem));
      } else {
        const message = error instanceof Error ? error.message : "AI Copilot belum tersedia.";
        setCopilotMessages((current) => current.map((messageItem) => messageItem.id === assistantId ? { ...messageItem, content: `Belum berhasil: ${message}` } : messageItem));
        toast.error(message);
      }
    } finally {
      if (copilotStreamRef.current === controller) copilotStreamRef.current = null;
      setAiBusy(false);
      setCopilotStartedAt(null);
    }
  }

  function askCopilot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void requestCopilot(copilotPrompt.trim());
  }

  function startAiCodeReview() {
    if (!webkuEntitlement?.aiReviewAvailable || !site) return;
    setCopilotMode("edit");
    setCopilotOpen(true);
    setActivityPanel("copilot");
    setMobilePanel("copilot");
    void requestCopilot("Review kode untuk bug, tampilan mobile, dan aksesibilitas.", "edit", true);
  }

  function stopCopilot() {
    copilotStreamRef.current?.abort();
  }

  function fixPreviewWithAi(error: string) {
    if (aiBusy) {
      toast.message("Copilot sedang memproses permintaan lain. Hentikan dulu untuk memperbaiki error ini.");
      return;
    }
    if (aiRemaining === 0) {
      toast.error("Kuota AI hari ini sudah habis.");
      return;
    }
    setCopilotMode("edit");
    setCopilotOpen(true);
    setActivityPanel("copilot");
    setMobilePanel("copilot");
    const prompt = `Perbaiki error pada preview ini tanpa mengubah fitur lain: ${error}`;
    setCopilotPrompt(prompt);
    void requestCopilot(prompt, "edit");
  }

  function cancelCopilotPatch() {
    setCopilotPatch(null);
    setExpandedChanges(new Set());
    setCopilotMessages((current) => [...current, { id: `cancel-${Date.now().toString(36)}`, role: "assistant", content: "Usulan perubahan dibatalkan. Kode di editor tidak berubah." }]);
  }

  async function applyCopilotPatch() {
    if (!copilotPatch) return;
    const previousFiles = { ...files };
    const nextFiles = { ...files, ...copilotPatch };
    await recordVersion("Sebelum perubahan Copilot", previousFiles);
    setCopilotUndoFiles(previousFiles);
    setCopilotUndoAfter(nextFiles);
    setFiles(nextFiles);
    setAutoPreviewFiles(nextFiles);
    const changedFile = Object.keys(copilotPatch).find((key) => !copilotPatch[key]?.startsWith("data:") && previousFiles[key] !== copilotPatch[key]);
    if (changedFile) {
      const before = previousFiles[changedFile] ?? "";
      const after = copilotPatch[changedFile] ?? before;
      const range = changedLineRange(before, after);
      setActiveFile(changedFile);
      setOpenTabs((current) => current.includes(changedFile) ? current : [...current, changedFile]);
      setMobilePanel("code");
      setHighlightedChange({ file: changedFile, ...range });
      window.setTimeout(() => setHighlightedChange((current) => current?.file === changedFile ? null : current), 4000);
    }
    setDirty(true);
    setCopilotPatch(null);
    setExpandedChanges(new Set());
    toast.success("Perubahan diterapkan dan preview dijalankan otomatis.");
  }

  async function undoCopilotPatch() {
    if (!copilotUndoFiles || !copilotUndoAfter) return;
    const canUndo = Object.keys(copilotUndoAfter).every((key) => files[key] === copilotUndoAfter[key]);
    if (!canUndo) {
      toast.error("Ada perubahan lanjutan di editor. Pulihkan versi sebelumnya dari riwayat agar perubahan tidak hilang.");
      return;
    }
    const previousFiles = { ...copilotUndoFiles };
    await recordVersion("Sebelum urungkan Copilot");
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
                  {webkuEntitlement ? <p className="mt-1 text-[10px] text-muted">Paket {webkuEntitlement.planName} · {sites.length}/{webkuEntitlement.limits.webSlots} slot</p> : null}
                </div>
              </div>
              {webkuEntitlement && sites.length >= webkuEntitlement.limits.webSlots ? <div className="mt-4 rounded border border-highlight/30 bg-highlight-soft p-3 text-xs text-ink">Slot website paket ini sudah terpakai. Website yang online tetap aktif; hapus situs yang tidak dipakai atau <Link href="/upgrade" className="font-semibold underline underline-offset-2">upgrade paket</Link> untuk menambah slot.</div> : null}
              <form onSubmit={createSite} className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(12rem,0.8fr)_auto] sm:items-end">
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
                <label className="block text-xs font-medium text-ink" htmlFor="webku-template">Template awal
                  <select id="webku-template" value={newSiteTemplate} onChange={(event) => setNewSiteTemplate(event.target.value as "static" | "nextjs")} className="mt-1.5 w-full rounded-[5px] border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent">
                    <option value="static">HTML, CSS, JavaScript</option>
                    <option value="nextjs">Next.js full-stack + API</option>
                  </select>
                </label>
                <Button type="submit" size="sm" disabled={busy === "create" || Boolean(webkuEntitlement && sites.length >= webkuEntitlement.limits.webSlots)}>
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
              <span className="text-xs text-muted">{webkuEntitlement ? `${sites.length}/${webkuEntitlement.limits.webSlots} slot · ${webkuEntitlement.planName}` : "Memuat batas paket…"}</span>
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
                {webkuEntitlement && sites.length < webkuEntitlement.limits.webSlots ? (
                  <button type="button" onClick={() => { setShowCreate(true); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="flex min-h-48 flex-col items-center justify-center rounded-[8px] border border-dashed border-line-strong bg-canvas p-5 text-center transition-colors hover:border-accent hover:bg-accent-soft/40">
                    <span className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-accent-text"><Plus className="size-5" aria-hidden="true" /></span>
                    <span className="mt-3 text-sm font-semibold text-ink">Buat website lain</span>
                    <span className="mt-1 text-xs text-muted">Sisa {webkuEntitlement.limits.webSlots - sites.length} slot website</span>
                  </button>
                ) : webkuEntitlement ? <div className="flex min-h-48 flex-col items-center justify-center rounded-[8px] border border-dashed border-line-strong bg-canvas p-5 text-center"><Crown className="size-6 text-accent-text" /><span className="mt-3 text-sm font-semibold text-ink">Semua slot terpakai</span><Link href="/upgrade" className="mt-2 text-xs font-semibold text-accent-text underline underline-offset-2">Lihat paket Upgrade</Link></div> : null}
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
            <span>WebKu mendukung project multi-file dan framework yang didukung Vercel.</span>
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
                  <Button size="sm" onClick={runProjectPreview} title="Jalankan preview atau buka hasil build Vercel">
                    <Play aria-hidden="true" /> <span className="hidden sm:inline">Run</span>
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setTemplatesOpen(true)} disabled={Boolean(busy)} title="Pilih template WebKu">
                    <LayoutTemplate aria-hidden="true" /><span className="hidden sm:inline">Template</span>
                  </Button>
                  <Button variant="secondary" size="sm" onClick={saveSite} disabled={!dirty || Boolean(busy)} title="Simpan draf">
                    {busy === "save" ? <LoaderCircle className="animate-spin" /> : <Save aria-hidden="true" />}<span className="hidden sm:inline">Simpan</span>
                  </Button>
                  {webkuEntitlement?.plan === "free" ? <Button asChild variant="secondary" size="sm" title="Unduh ZIP tersedia mulai Essential"><Link href="/upgrade"><Lock aria-hidden="true" /><span className="hidden sm:inline">Upgrade</span></Link></Button> : webkuEntitlement ? <Button type="button" variant="secondary" size="sm" onClick={() => void downloadSiteZip()} disabled={Boolean(busy)} title="Unduh index.html, styles.css, dan script.js"><Download aria-hidden="true" /><span className="hidden sm:inline">ZIP</span></Button> : <Button type="button" variant="secondary" size="sm" disabled title="Memeriksa paket"><LoaderCircle className="animate-spin" /></Button>}
                  {site.status === "published" ? (webkuEntitlement?.plan === "free" ? <Button asChild variant="secondary" size="sm" title="Unduh QR code tersedia mulai Essential"><Link href="/upgrade"><Lock aria-hidden="true" /><span className="hidden sm:inline">Upgrade</span></Link></Button> : webkuEntitlement ? <Button type="button" variant="secondary" size="sm" onClick={() => void downloadSiteQr()} disabled={Boolean(busy)} aria-label="Unduh QR code website sebagai PNG" title="Unduh QR code sebagai PNG"><QrCode aria-hidden="true" /><span className="hidden sm:inline">QR</span></Button> : <Button type="button" variant="secondary" size="sm" disabled title="Memeriksa paket"><LoaderCircle className="animate-spin" /></Button>) : null}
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
            <nav role="tablist" aria-label="Panel editor WebKu" className="grid h-11 shrink-0 grid-cols-5 border-b border-line bg-surface lg:hidden">
              {([
                ["files", "File", Files],
                ["code", "Kode", Code2],
                ["preview", "Preview", Globe2],
                ["copilot", "Copilot", Sparkles],
                ["settings", "Env", Settings],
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
                    if (panel === "settings") { setActivityPanel("settings"); if (site.vercel_project_id) void loadEnvironmentVariables(); void loadWebkuStats(); }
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
                      if (panel === "settings") { if (site.vercel_project_id) void loadEnvironmentVariables(); void loadWebkuStats(); }
                    }}
                    className={`relative flex size-10 items-center justify-center rounded-[5px] transition-colors hover:bg-surface-2 ${activityPanel === panel ? "text-accent-text" : "text-muted"}`}
                  >
                    {activityPanel === panel ? <span className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-accent" /> : null}
                    <Icon className="size-5" aria-hidden="true" />
                  </button>
                ))}
              </nav>

              {(activityPanel === "explorer" || activityPanel === "search" || activityPanel === "settings") ? (
                <aside className={`min-h-0 w-full flex-col border-r border-line bg-surface ${(mobilePanel === "files" && activityPanel === "explorer") || (mobilePanel === "settings" && activityPanel === "settings") ? "flex" : "hidden"} lg:col-start-2 ${activityPanel === "explorer" || activityPanel === "search" || activityPanel === "settings" ? "lg:flex" : "lg:hidden"} lg:w-[var(--explorer-width)]`} style={{ "--explorer-width": `${explorerWidth}px` } as React.CSSProperties}>
                  <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line px-3">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{activityPanel === "explorer" ? "Explorer" : activityPanel === "search" ? "Cari file" : "Pengaturan"}</span>
                    {activityPanel === "explorer" ? <div className="flex items-center gap-1">
                      <span className="truncate text-[10px] text-muted">{site.subdomain}</span>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label="Tambah file" title="Tambah file" onClick={addProjectFile}><Plus /></Button>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label="Impor project ZIP" title="Impor project ZIP" onClick={() => zipUploadRef.current?.click()}><Upload /></Button>
                      <input ref={zipUploadRef} type="file" accept=".zip,application/zip" className="hidden" onChange={(event) => void importProjectZip(event)} />
                    </div> : null}
                  </div>
                  {activityPanel === "explorer" ? (
                    <div className="min-h-0 flex-1 overflow-y-auto py-2">
                      <p className="mb-1 px-3 text-[9px] font-semibold uppercase tracking-wide text-muted">Berkas proyek</p>
                      {projectFileEntries(files).map((file) => {
                        const isCore = coreEditorKeys.has(file.key);
                        const Icon = file.filename.endsWith(".html") ? FileCode2 : file.filename.endsWith(".css") ? Palette : FileJson2;
                        const color = file.filename.endsWith(".html") ? "text-orange-400" : file.filename.endsWith(".css") ? "text-blue-400" : file.filename.endsWith(".js") || file.filename.endsWith(".ts") ? "text-yellow-500" : "text-muted";
                        return (
                          <div key={file.key} className={`group flex h-8 w-full items-center ${activeFile === file.key ? "bg-accent-soft" : "hover:bg-surface-2"}`}>
                            <button type="button" onClick={() => openFile(file.key)} className={`flex min-w-0 flex-1 items-center gap-2 px-3 text-left text-xs ${activeFile === file.key ? "text-ink" : "text-ink-soft"}`}>
                              <Icon className={`size-4 shrink-0 ${color}`} aria-hidden="true" /><span className="truncate">{file.filename}</span>
                            </button>
                            {!isCore ? <button type="button" aria-label={`Hapus ${file.filename}`} title={`Hapus ${file.filename}`} onClick={() => removeProjectFile(file.filename)} className="mr-1 rounded p-1 text-muted opacity-0 hover:bg-surface hover:text-danger focus:opacity-100 group-hover:opacity-100"><Trash2 className="size-3" /></button> : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : activityPanel === "search" ? (
                    <div className="min-h-0 flex-1 overflow-y-auto p-3">
                      <label htmlFor="webku-file-search" className="sr-only">Cari di file</label>
                      <input id="webku-file-search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Cari teks…" className="w-full rounded border border-line bg-canvas px-2 py-1.5 text-xs outline-none focus:border-accent" />
                      <div className="mt-2 space-y-2">
                        {projectFileEntries(files).filter((file) => !searchQuery || (files[file.key] ?? "").toLowerCase().includes(searchQuery.toLowerCase())).map((file) => {
                          const lines = (files[file.key] ?? "").split("\n").map((text, index) => ({ text, index })).filter(({ text }) => !searchQuery || text.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 12);
                          return <div key={file.key}><button type="button" onClick={() => openFile(file.key)} className="text-[10px] font-semibold text-accent-text">{file.filename}</button>{lines.map(({ text, index }) => <button key={index} type="button" onClick={() => openFile(file.key)} className="block w-full truncate text-left font-mono text-[9px] text-muted hover:text-ink">{index + 1}: {text}</button>)}</div>;
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">
                      <section className="space-y-3">
                        <p className="text-xs leading-relaxed text-muted">Tampilan editor</p>
                        <div className="flex gap-2">
                          <Button size="sm" variant={isDark ? "secondary" : "ghost"} onClick={() => setIsDark(true)}>Gelap</Button>
                          <Button size="sm" variant={!isDark ? "secondary" : "ghost"} onClick={() => setIsDark(false)}>Terang</Button>
                        </div>
                      </section>
                      <section className="space-y-3 border-t border-line pt-4">
                        <div className="flex items-center justify-between gap-2">
                          <div><h3 className="text-xs font-semibold text-ink">Environment Vercel</h3><p className="mt-1 text-[10px] leading-relaxed text-muted">Rahasia backend dan koneksi database.</p></div>
                          {site.vercel_project_id ? <Button type="button" size="icon-sm" variant="ghost" aria-label="Muat ulang environment variables" onClick={() => void loadEnvironmentVariables()} disabled={envLoading}>{envLoading ? <LoaderCircle className="animate-spin" /> : <Undo2 />}</Button> : null}
                        </div>
                        {!site.vercel_project_id ? <p className="rounded border border-line bg-canvas p-2 text-[10px] leading-relaxed text-muted">Publish project sekali agar LearnCode membuat project Vercel, lalu environment variables bisa ditambahkan.</p> : (
                          <>
                            <p className="text-[10px] leading-relaxed text-muted">Nilai disimpan langsung di project Vercel dan tidak ditampilkan kembali di LearnCode. Perubahan diterapkan setelah publish ulang.</p>
                            <div className="space-y-1.5">
                              {envLoading ? <p className="text-[10px] text-muted">Memuat variabel…</p> : envVariables.length ? envVariables.map((variable) => (
                                <div key={variable.id ?? variable.key} className="flex items-start justify-between gap-2 rounded border border-line bg-canvas px-2 py-1.5">
                                  <div className="min-w-0"><p className="break-all font-mono text-[10px] text-ink">{variable.key}</p><p className="text-[9px] text-muted">{variable.target.join(", ") || "Semua environment"}</p></div>
                                  <button type="button" aria-label={`Hapus ${variable.key}`} onClick={() => void removeEnvironmentVariable(variable)} disabled={busy === `env-${variable.id}`} className="rounded p-1 text-muted hover:text-danger"><Trash2 className="size-3" /></button>
                                </div>
                              )) : <p className="text-[10px] text-muted">Belum ada environment variable.</p>}
                            </div>
                            <form onSubmit={(event) => void saveEnvironmentVariable(event)} className="space-y-2 border-t border-line pt-3">
                              <label className="block text-[10px] text-muted">Nama variabel<input value={envKey} onChange={(event) => setEnvKey(event.target.value)} required maxLength={64} pattern="[A-Za-z_][A-Za-z0-9_]{0,63}" placeholder="DATABASE_URL" className="mt-1 w-full rounded border border-line bg-canvas px-2 py-1.5 font-mono text-[10px] text-ink outline-none focus:border-accent" /></label>
                              <label className="block text-[10px] text-muted">Nilai rahasia<input type="password" autoComplete="new-password" value={envValue} onChange={(event) => setEnvValue(event.target.value)} required maxLength={4000} className="mt-1 w-full rounded border border-line bg-canvas px-2 py-1.5 font-mono text-[10px] text-ink outline-none focus:border-accent" /></label>
                              <div className="space-y-1 text-[10px] text-muted"><span>Dipakai di</span>{(["production", "preview", "development"] as const).map((target) => <label key={target} className="flex items-center gap-2 capitalize"><input type="checkbox" checked={envTargets.includes(target)} onChange={(event) => setEnvTargets((current) => event.target.checked ? [...current, target] : current.filter((item) => item !== target))} />{target}</label>)}</div>
                              <Button type="submit" size="sm" disabled={busy === "env" || !envTargets.length} className="w-full">{busy === "env" ? <LoaderCircle className="animate-spin" /> : <Plus />}Tambah variabel</Button>
                            </form>
                          </>
                        )}
                      </section>
                      <section className="space-y-3 border-t border-line pt-4" aria-label="Watermark website">
                        <div><h3 className="text-xs font-semibold text-ink">Watermark website</h3><p className="mt-1 text-[10px] leading-relaxed text-muted">Watermark disisipkan pada salinan deployment, bukan pada kode draf. Perubahan berlaku setelah publish ulang.</p></div>
                        {!webkuEntitlement || webkuEntitlement.plan === "free" ? <div className="flex items-center justify-between gap-3 rounded border border-line bg-canvas p-2"><p className="flex items-center gap-2 text-[10px] text-muted"><Lock className="size-3.5 shrink-0" />Paket Gratis menampilkan “Dibuat di LearnCode”.</p><Button asChild variant="secondary" size="sm"><Link href="/upgrade">Upgrade</Link></Button></div> : <Button type="button" variant="secondary" size="sm" className="w-full justify-between" onClick={() => void toggleWatermark()} disabled={busy === "watermark"}><span>{site.watermark_enabled ? "Watermark aktif" : "Watermark nonaktif"}</span><span className="font-semibold">{busy === "watermark" ? <LoaderCircle className="animate-spin" /> : site.watermark_enabled ? "Matikan" : "Aktifkan"}</span></Button>}
                      </section>
                      {webkuEntitlement?.limits.webkuVisitorStats && hasTrackableWebkuPages(files) ? <section className="space-y-3 border-t border-line pt-4" aria-label="Statistik pengunjung">
                        <div className="flex items-center justify-between gap-2"><div><h3 className="text-xs font-semibold text-ink">Statistik pengunjung</h3><p className="mt-1 text-[10px] text-muted">Pageview 30 hari · tanpa cookie atau identitas pengunjung.</p></div>{site.analytics_enabled ? <Button type="button" size="icon-sm" variant="ghost" aria-label="Muat ulang statistik" onClick={() => void loadWebkuStats()} disabled={webkuStatsLoading}>{webkuStatsLoading ? <LoaderCircle className="animate-spin" /> : <Undo2 />}</Button> : null}</div>
                        {!site.analytics_enabled ? <p className="rounded border border-line bg-canvas p-2 text-[10px] leading-relaxed text-muted">Tracking belum ada pada deployment ini. Publish ulang dengan paket Advanced untuk mengaktifkannya.</p> : webkuStatsLoading && !webkuStats ? <p className="text-[10px] text-muted">Memuat statistik…</p> : webkuStats ? <><p className="rounded border border-line bg-canvas p-3 text-sm font-semibold text-ink">{webkuStats.totalViews30Days.toLocaleString("id-ID")} <span className="text-[10px] font-normal text-muted">pageview dalam 30 hari</span></p><div className="max-h-36 space-y-1 overflow-y-auto">{webkuStats.daily.slice(-7).map((day) => { const max = Math.max(1, ...webkuStats.daily.map((item) => item.views)); return <div key={day.date} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-2 text-[9px] text-muted"><span>{new Date(`${day.date}T00:00:00`).toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}</span><span className="h-1.5 overflow-hidden rounded bg-surface-2"><span className="block h-full rounded bg-accent" style={{ width: `${Math.max(3, day.views / max * 100)}%` }} /></span><span className="text-right tabular-nums">{day.views}</span></div>; })}</div></> : <p className="text-[10px] text-muted">Belum ada pageview tercatat.</p>}
                      </section> : null}
                    </div>
                  )}
                </aside>
              ) : null}
              {(activityPanel === "explorer" || activityPanel === "search" || activityPanel === "settings") ? (
                <button type="button" aria-label="Ubah lebar Explorer" onPointerDown={() => setResizeTarget("explorer")} className="hidden w-1 cursor-col-resize bg-transparent hover:bg-accent/50 lg:col-start-3 lg:block" />
              ) : null}

              <section className={`flex min-h-0 min-w-0 flex-col overflow-hidden bg-canvas ${mobilePanel === "copilot" || mobilePanel === "files" || mobilePanel === "settings" ? "hidden" : "flex"} lg:col-start-4`}>
                <div role="tablist" aria-label="Tab file terbuka" className="flex h-10 shrink-0 items-stretch overflow-x-auto border-b border-line bg-surface">
                  {openTabs.map((fileKey) => {
                    const file = projectFileEntries(files).find((item) => item.key === fileKey)!;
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
                {files[activeFile]?.startsWith("data:") ? <p className="shrink-0 border-b border-line bg-highlight-soft px-3 py-1.5 text-[10px] text-muted">Aset biner tersimpan dan akan ikut saat publish. Impor ZIP baru untuk mengganti file ini.</p> : null}
                {files["package.json"] || files["vercel.json"] ? <p className="shrink-0 border-b border-line bg-accent-soft px-3 py-1.5 text-[10px] leading-relaxed text-accent-text">Project framework: build dan backend berjalan di Vercel saat publish. Preview lokal di samping hanya untuk HTML/CSS/JavaScript dasar.</p> : null}
                <CodeWorkspace
                  key={site.id}
                  initialFiles={site.files}
                  controlledFiles={files}
                  onFilesChange={(next) => { setFiles(next as WebkuEditorFiles); setDirty(true); }}
                  editorHeight="h-full"
                  fillHeight
                  ideMode
                  showToolbar={false}
                  showConsolePanel={consoleOpen}
                  activeFile={activeFile}
                  activeFileReadOnly={files[activeFile]?.startsWith("data:") ?? false}
                  onActiveFileChange={setActiveFile}
                  mobileView={mobilePanel === "preview" ? "preview" : "code"}
                  editorTheme={isDark ? "dark" : "light"}
                  previewVisible={previewOpen}
                  onCursorPosition={setCursorPosition}
                  highlightedFile={highlightedChange?.file ?? null}
                  highlightedLines={highlightedLineRange}
                  onFixWithAi={fixPreviewWithAi}
                  autoRunFiles={autoPreviewFiles}
                  className="min-h-0 min-w-0 flex-1 rounded-none border-0"
                />
                <div className="flex h-6 shrink-0 items-center justify-between border-t border-line bg-accent px-2 text-[10px] text-white">
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setConsoleOpen((open) => !open)} className="inline-flex items-center gap-1"><Terminal className="size-3" />Console</button>
                    <button type="button" onClick={() => setPreviewOpen((open) => !open)} className="hidden items-center gap-1 sm:inline-flex"><Globe2 className="size-3" />Preview</button>
                    <span>Ln {cursorPosition.line}, Col {cursorPosition.column}</span>
                  </div>
                  <div className="flex items-center gap-3"><span>{projectFileEntries(files).find((file) => file.key === activeFile)?.label}</span><span>{busy === "save" ? "Menyimpan…" : dirty ? "Belum disimpan" : "Tersimpan"}</span></div>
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
                  {webkuEntitlement?.aiReviewAvailable ? <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-canvas px-3 py-2"><p className="text-[9px] leading-relaxed text-muted">Review bug, tampilan HP, dan aksesibilitas memakai kuota AI.</p>{webkuEntitlement.plan === "advanced" ? <Button type="button" size="sm" variant="secondary" className="shrink-0" onClick={startAiCodeReview} disabled={aiBusy || aiRemaining === 0}><Sparkles aria-hidden="true" />Review kode</Button> : <Button asChild size="sm" variant="secondary" className="shrink-0"><Link href="/upgrade"><Lock aria-hidden="true" />Upgrade</Link></Button>}</div> : null}
                  <div className="flex min-h-0 flex-1 flex-col">
                    <div ref={copilotMessagesEndRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 [overflow-wrap:anywhere]">
                      {copilotMessages.length ? copilotMessages.map((message) => (
                        <div key={message.id} className={`mb-3 flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[95%] rounded-[7px] p-3 text-xs leading-relaxed [overflow-wrap:anywhere] ${message.role === "user" ? "lc-primary-button bg-accent text-white" : "border border-line bg-canvas text-ink-soft [&>*+*]:mt-2"}`}>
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
                            ) : aiBusy && message.role === "assistant" ? <span role="status" className="inline-flex items-center gap-2 text-muted"><Sparkles className="size-3 animate-pulse text-accent-text" /><span className="copilot-thinking-shimmer">Sedang berpikir…</span><span className="font-mono tabular-nums">{copilotElapsedSeconds} dtk</span></span> : null}
                            {message.role === "assistant" && copilotFileProgress(message.content).length ? <ol aria-label="Langkah Copilot" className="mt-2 space-y-1 border-t border-line/70 pt-2 text-[10px] text-muted">{copilotFileProgress(message.content).map((step, index) => <li key={`${step.filename}-${index}`} className="flex items-center gap-2"><span className="shrink-0">{step.complete ? <Check className="size-3 text-ok" /> : <LoaderCircle className="size-3 animate-spin text-accent-text" />}</span><span>{step.complete ? "Usulan siap untuk" : "Menyusun"} {step.filename}</span></li>)}</ol> : null}
                          </div>
                        </div>
                      )) : <p className="rounded-[6px] border border-dashed border-line-strong p-3 text-xs leading-relaxed text-muted">Mulai percakapan atau minta Copilot mengubah kode yang dipilih.</p>}
                      {copilotPatch ? (
                        <section aria-label="Ringkasan perubahan file" className="mt-3 space-y-2">
                          <h3 className="text-xs font-semibold text-ink">Usulan perubahan</h3>
                          {Object.keys(copilotPatch).map((key) => {
                            const filename = pathForEditorKey(key);
                            const oldCode = copilotBaseFiles[key] ?? "";
                            const newCode = copilotPatch[key] ?? oldCode;
                            const summary = summarizeFileChange(oldCode, newCode);
                            const expanded = expandedChanges.has(key);
                            return <article key={key} className="rounded border border-accent/20 p-2"><p className="text-xs font-semibold">{filename} · {summary.details}</p><p className="mt-1 break-words font-mono text-[10px] [overflow-wrap:anywhere]">{summary.excerpt}</p><Button type="button" variant="ghost" size="sm" className="mt-1" aria-expanded={expanded} onClick={() => setExpandedChanges((current) => { const next = new Set(current); if (next.has(key)) next.delete(key); else next.add(key); return next; })}>{expanded ? "Tutup" : "Lihat perubahan"}</Button>{expanded ? <div className="mt-2 grid gap-2"><pre className="max-h-40 overflow-auto whitespace-pre rounded bg-code-bg p-2 font-mono text-[9px]">{oldCode}</pre><pre className="max-h-40 overflow-auto whitespace-pre rounded bg-code-bg p-2 font-mono text-[9px]">{newCode}</pre></div> : null}</article>;
                          })}
                        </section>
                      ) : null}
                    </div>
                    <div className="shrink-0 border-t border-line p-2">
                      <div className="mb-2 flex justify-end gap-1">
                        <Button type="button" variant="ghost" size="sm" disabled={!copilotPatch} onClick={cancelCopilotPatch}><X />Batalkan</Button>
                        {copilotUndoFiles ? <Button type="button" variant="secondary" size="sm" disabled={!copilotUndoAfter || !Object.keys(copilotUndoAfter).every((key) => files[key] === copilotUndoAfter[key])} onClick={undoCopilotPatch}><Undo2 />Urungkan</Button> : null}
                        <Button type="button" size="sm" disabled={!copilotPatch || aiBusy} onClick={applyCopilotPatch}><Check />Terapkan</Button>
                      </div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="inline-flex rounded-[5px] border border-line bg-canvas p-0.5" role="group" aria-label="Mode Copilot">
                          <button type="button" aria-pressed={copilotMode === "ask"} onClick={() => setCopilotMode("ask")} className={`rounded px-2.5 py-1 text-[10px] ${copilotMode === "ask" ? "lc-primary-button bg-accent text-white" : "text-muted hover:text-ink"}`}>Tanya</button>
                          <button type="button" aria-pressed={copilotMode === "edit"} onClick={() => setCopilotMode("edit")} className={`rounded px-2.5 py-1 text-[10px] ${copilotMode === "edit" ? "lc-primary-button bg-accent text-white" : "text-muted hover:text-ink"}`}>Edit</button>
                        </div>
                        <span className="text-[9px] text-muted">{aiRemaining === null ? "Kuota: —" : `Sisa kuota AI: ${aiRemaining}`}</span>
                      </div>
                      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[9px] text-muted">Konteks:</span>
                        {projectFileEntries(files).filter((file) => !files[file.key]?.startsWith("data:")).map((file) => (
                          <label key={file.key} className="inline-flex max-w-32 items-center gap-1 text-[9px] text-ink-soft">
                            <input type="checkbox" checked={contextFiles.includes(file.key)} onChange={(event) => setContextFiles((current) => event.target.checked ? [...current, file.key] : current.filter((key) => key !== file.key))} className="accent-accent" /><span className="truncate" title={file.filename}>{file.filename}</span>
                          </label>
                        ))}
                      </div>
                      <form onSubmit={askCopilot}>
                        <label htmlFor="webku-copilot-prompt" className="sr-only">Instruksi untuk Copilot</label>
                        <textarea id="webku-copilot-prompt" value={copilotPrompt} onChange={(event) => setCopilotPrompt(event.target.value)} maxLength={3400} rows={3} placeholder={copilotMode === "edit" ? "Contoh: rapikan navbar agar responsif…" : "Tanyakan HTML, CSS, atau JavaScript…"} className="max-h-28 min-h-16 w-full resize-y rounded-[6px] border border-line bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-accent" />
                        <div className="mt-2 flex items-center justify-between gap-2"><span className="text-[9px] text-muted">{contextFiles.length} file sebagai konteks</span>{aiBusy ? <Button type="button" variant="secondary" size="sm" onClick={stopCopilot}><X />Hentikan</Button> : <Button type="submit" size="sm" disabled={!copilotPrompt.trim() || aiRemaining === 0}><Sparkles />{copilotMode === "edit" ? "Minta edit" : "Kirim"}</Button>}</div>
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

          <Dialog open={templatesOpen} onOpenChange={setTemplatesOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Template WebKu</DialogTitle>
                <DialogDescription>Template responsif untuk membantu memulai. Essential membuka lima template ini; Advanced mendapat seluruh koleksi yang tersedia.</DialogDescription>
              </DialogHeader>
              <div className="grid max-h-[min(65dvh,38rem)] gap-3 overflow-y-auto sm:grid-cols-2">
                {WEBKU_TEMPLATE_CATALOG.map((template) => {
                  const locked = !webkuEntitlement || webkuEntitlement.plan === "free";
                  return <article key={template.id} className="flex flex-col rounded-lg border border-line bg-canvas p-4">
                    <div className="flex items-start justify-between gap-3"><h3 className="text-sm font-semibold text-ink">{template.title}</h3>{locked ? <Lock className="size-4 shrink-0 text-muted" aria-label="Terkunci" /> : <LayoutTemplate className="size-4 shrink-0 text-accent-text" aria-hidden="true" />}</div>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-muted">{template.description}</p>
                    <div className="mt-4">{locked ? <Button asChild variant="secondary" size="sm" className="w-full"><Link href="/upgrade"><Lock aria-hidden="true" />Upgrade</Link></Button> : <Button type="button" size="sm" className="w-full" onClick={() => void applyWebkuTemplate(template.id)} disabled={Boolean(busy)}>{busy === "template" ? <LoaderCircle className="animate-spin" /> : <LayoutTemplate aria-hidden="true" />}Terapkan template</Button>}</div>
                  </article>;
                })}
              </div>
              <p className="text-[10px] leading-relaxed text-muted">Tidak menggunakan gambar berhak cipta atau gambar dari pihak ketiga. Template akan mengganti kode pada editor; situs tidak dipublish otomatis.</p>
            </DialogContent>
          </Dialog>

          <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Riwayat versi</DialogTitle>
                <DialogDescription>Riwayat disimpan di server akunmu · {versionHistory.length}/{versionLimit} versi paket. Pulihkan versi untuk memuatnya sebagai draf—tidak langsung dipublikasikan.</DialogDescription>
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
              <p className="text-[10px] leading-relaxed text-muted">Snapshot tersimpan aman di akunmu. Batas riwayat mengikuti paket aktif dan diperiksa kembali oleh server pada setiap pembuatan versi.</p>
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
