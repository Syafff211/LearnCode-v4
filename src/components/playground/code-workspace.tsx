"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { loader, type Monaco } from "@monaco-editor/react";
import { AlertTriangle, Monitor, Play, RotateCcw, Save, Smartphone, Tablet, Terminal, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { LoadingIndicator } from "@/components/loading-screen";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { buildPreviewDocument, isValidConsoleMessage, type ConsoleEntry, type PlaygroundFiles } from "@/lib/playground";
import { cn } from "@/lib/utils";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-code-bg">
      <LoadingIndicator label="Memuat editor…" className="font-mono text-[11px] uppercase tracking-[0.1em]" />
    </div>
  ),
});

export type FileKey = keyof PlaygroundFiles;

const tabs: { key: FileKey; label: string; language: string; id: string }[] = [
  { key: "html", label: "HTML", language: "html", id: "tab-html" },
  { key: "css", label: "CSS", language: "css", id: "tab-css" },
  { key: "js", label: "JS", language: "javascript", id: "tab-js" },
];

if (typeof window !== "undefined") {
  loader.config({ paths: { vs: "/monaco/vs" } });
}

const STORAGE_KEY = "learncode-playground-v1";

type SavedProject = {
  files: PlaygroundFiles;
  savedAt: string;
};

function defineThemes(monaco: Monaco) {
  monaco.editor.defineTheme("learncode-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: "8A877D", fontStyle: "italic" },
      { token: "keyword", foreground: "1E4C3D" },
      { token: "string", foreground: "7A5310" },
      { token: "tag", foreground: "1E4C3D" },
      { token: "attribute.name", foreground: "7A5310" },
      { token: "attribute.value", foreground: "3F5E4C" },
      { token: "number", foreground: "8A4B1E" },
    ],
    colors: {
      "editor.background": "#F5F2E9",
      "editor.foreground": "#26251F",
      "editorLineNumber.foreground": "#A8A296",
      "editorLineNumber.activeForeground": "#4A473E",
      "editor.selectionBackground": "#DDE8E1",
      "editor.lineHighlightBackground": "#ECE8DC",
      "editorCursor.foreground": "#1E4C3D",
      "editorIndentGuide.background1": "#E2DDD0",
    },
  });
  monaco.editor.defineTheme("learncode-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "8F8B7F", fontStyle: "italic" },
      { token: "keyword", foreground: "A9CFB9" },
      { token: "string", foreground: "E0B369" },
      { token: "tag", foreground: "A9CFB9" },
      { token: "attribute.name", foreground: "E0B369" },
      { token: "attribute.value", foreground: "B9D4C4" },
      { token: "number", foreground: "E2A176" },
    ],
    colors: {
      "editor.background": "#171814",
      "editor.foreground": "#EDEADF",
      "editorLineNumber.foreground": "#5C5D52",
      "editorLineNumber.activeForeground": "#B3AFA3",
      "editor.selectionBackground": "#2C4437",
      "editor.lineHighlightBackground": "#1F241D",
      "editorCursor.foreground": "#A9CFB9",
      "editorIndentGuide.background1": "#2A2B24",
    },
  });
}

function readSavedProject(): SavedProject | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedProject>;
    if (
      parsed.files &&
      typeof parsed.files.html === "string" &&
      typeof parsed.files.css === "string" &&
      typeof parsed.files.js === "string"
    ) {
      return {
        files: parsed.files,
        savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function CodeWorkspace({
  initialFiles,
  controlledFiles,
  allowSave = false,
  showExplorer = false,
  fillHeight = false,
  mobileView,
  autoRunFiles,
  ideMode = false,
  showToolbar = true,
  showConsolePanel = true,
  activeFile,
  activeFileReadOnly = false,
  editorTheme,
  onActiveFileChange,
  onCursorPosition,
  highlightedFile,
  highlightedLines,
  onFixWithAi,
  previewVisible = true,
  onFilesChange,
  onExternalSave,
  className,
  editorHeight = "h-[300px] sm:h-[380px] lg:h-[440px]",
}: {
  initialFiles: PlaygroundFiles;
  controlledFiles?: PlaygroundFiles;
  allowSave?: boolean;
  showExplorer?: boolean;
  fillHeight?: boolean;
  mobileView?: "code" | "preview";
  autoRunFiles?: PlaygroundFiles | null;
  ideMode?: boolean;
  showToolbar?: boolean;
  showConsolePanel?: boolean;
  activeFile?: string;
  activeFileReadOnly?: boolean;
  editorTheme?: "dark" | "light";
  onActiveFileChange?: (file: string) => void;
  onCursorPosition?: (position: { line: number; column: number }) => void;
  highlightedFile?: string | null;
  highlightedLines?: { start: number; end: number } | null;
  onFixWithAi?: (error: string) => void;
  previewVisible?: boolean;
  onFilesChange?: (files: PlaygroundFiles) => void;
  onExternalSave?: () => void;
  className?: string;
  editorHeight?: string;
}) {
  const { resolvedTheme } = useTheme();
  const [files, setFiles] = React.useState<PlaygroundFiles>(initialFiles);
  const [localActiveTab, setLocalActiveTab] = React.useState<string>("html");
  const activeTab = activeFile ?? localActiveTab;
  const activeDescriptor = tabs.find((tab) => tab.key === activeTab);
  const activeLanguage = activeDescriptor?.language ?? (activeTab.endsWith(".css") ? "css" : /\.(?:js|jsx|mjs|cjs|ts|tsx)$/.test(activeTab) ? "typescript" : activeTab.endsWith(".json") ? "json" : activeTab.endsWith(".html") ? "html" : "plaintext");
  const [previewDevice, setPreviewDevice] = React.useState<"mobile" | "tablet" | "desktop">("desktop");
  const [splitPercent, setSplitPercent] = React.useState(50);
  const [consoleHeight, setConsoleHeight] = React.useState(160);
  const [resizingConsole, setResizingConsole] = React.useState(false);
  const [renderedFiles, setRenderedFiles] = React.useState<PlaygroundFiles>(initialFiles);
  const [iframeKey, setIframeKey] = React.useState(0);
  const [previewLoading, setPreviewLoading] = React.useState(true);
  const [previewError, setPreviewError] = React.useState("");
  const [entries, setEntries] = React.useState<ConsoleEntry[]>([]);
  const [saved, setSaved] = React.useState<SavedProject | null>(null);
  const [announcement, setAnnouncement] = React.useState("");
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const workspaceRef = React.useRef<HTMLDivElement | null>(null);
  const splitGridRef = React.useRef<HTMLDivElement | null>(null);
  const draggingSplitRef = React.useRef(false);
  const cursorSubscriptionRef = React.useRef<{ dispose: () => void } | null>(null);
  const editorRef = React.useRef<import("monaco-editor").editor.IStandaloneCodeEditor | null>(null);
  const decorationsRef = React.useRef<string[]>([]);
  const monacoTheme = editorTheme ?? (resolvedTheme === "dark" ? "dark" : "light");

  React.useEffect(() => () => cursorSubscriptionRef.current?.dispose(), []);

  React.useEffect(() => {
    if (!resizingConsole) return;
    function onPointerMove(event: PointerEvent) {
      const bounds = workspaceRef.current?.getBoundingClientRect();
      if (bounds) setConsoleHeight(Math.max(88, Math.min(420, bounds.bottom - event.clientY)));
    }
    function onPointerUp() { setResizingConsole(false); }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [resizingConsole]);

  React.useEffect(() => {
    // localStorage is only readable after hydration. The "saved project" badge
    // is intentionally not part of the server HTML, so this value cannot be
    // derived during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(readSavedProject());
  }, []);

  React.useEffect(() => {
    if (!autoRunFiles) return;
    const frame = window.requestAnimationFrame(() => {
      setEntries([]);
      setPreviewError("");
      setPreviewLoading(true);
      setRenderedFiles({ ...autoRunFiles });
      setIframeKey((key) => key + 1);
      setAnnouncement("Kode Copilot dijalankan. Preview dan console diperbarui.");
    });
    return () => window.cancelAnimationFrame(frame);
  }, [autoRunFiles]);

  React.useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      if (!isValidConsoleMessage(event.data)) return;
      setEntries((current) => [
        ...current.slice(-49),
        { level: event.data.level, text: event.data.text, time: Date.now() },
      ]);
      if (event.data.level === "error") setPreviewError(event.data.text);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const editorFiles = controlledFiles ?? files;
  const srcDoc = React.useMemo(() => buildPreviewDocument(renderedFiles), [renderedFiles]);
  const errorCount = entries.filter((entry) => entry.level === "error").length;

  React.useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const model = editor.getModel();
    const shouldHighlight = Boolean(model && highlightedFile === activeTab && highlightedLines);
    const lineCount = model?.getLineCount() ?? 1;
    const start = Math.max(1, Math.min(highlightedLines?.start ?? 1, lineCount));
    const end = Math.max(start, Math.min(highlightedLines?.end ?? start, lineCount));
    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, shouldHighlight ? [{
      range: { startLineNumber: start, startColumn: 1, endLineNumber: end, endColumn: model!.getLineMaxColumn(end) },
      options: { isWholeLine: true, className: "webku-ai-change-line", glyphMarginClassName: "webku-ai-change-glyph" },
    }] : []);
    if (shouldHighlight) editor.revealLineInCenter(start);
  }, [activeTab, highlightedFile, highlightedLines]);
  const dirty = tabs.some((tab) => editorFiles[tab.key] !== renderedFiles[tab.key]);

  function run() {
    setEntries([]);
    setPreviewError("");
    setPreviewLoading(true);
    setRenderedFiles({ ...editorFiles });
    setIframeKey((key) => key + 1);
    setAnnouncement("Kode dijalankan. Preview dan console diperbarui.");
  }

  function reset() {
    const changed = tabs.some((tab) => editorFiles[tab.key] !== initialFiles[tab.key]);
    if (changed && !window.confirm("Kembalikan kode ke contoh awal? Perubahan kamu akan hilang.")) {
      return;
    }
    setFiles(initialFiles);
    onFilesChange?.(initialFiles);
    setRenderedFiles(initialFiles);
    setIframeKey((key) => key + 1);
    setEntries([]);
    setAnnouncement("Kode dikembalikan ke contoh awal.");
    toast.success("Kode direset ke contoh awal.");
  }

  function saveProject() {
    try {
      const project: SavedProject = { files: editorFiles, savedAt: new Date().toISOString() };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      setSaved(project);
      toast.success("Tersimpan di browser ini", {
        description: "Proyek playground disimpan di localStorage perangkat, bukan di akunmu.",
      });
    } catch {
      toast.error("Penyimpanan browser tidak tersedia");
    }
  }

  function loadProject() {
    const project = readSavedProject();
    if (!project) {
      toast.error("Belum ada proyek tersimpan di browser ini");
      return;
    }
    setFiles(project.files);
    onFilesChange?.(project.files);
    setRenderedFiles(project.files);
    setIframeKey((key) => key + 1);
    setEntries([]);
    setAnnouncement("Proyek tersimpan dimuat ke editor.");
    toast.success("Proyek tersimpan dimuat");
  }

  return (
    <div ref={workspaceRef} className={cn("flex flex-col overflow-hidden rounded-[8px] border border-line bg-surface", fillHeight && "h-full min-h-0", className)}>
      {showToolbar ? <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-2 py-1.5">
        <div role="tablist" aria-label="Berkas kode" className="flex items-center gap-0.5">
          {showExplorer ? <span className="mr-1.5 hidden border-r border-line pr-2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted sm:inline">Explorer</span> : null}
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={tab.id}
              aria-selected={activeTab === tab.key}
              aria-controls="editor-panel"
              onClick={() => { setLocalActiveTab(tab.key); onActiveFileChange?.(tab.key); }}
              className={cn(
                "rounded-[4px] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text",
                activeTab === tab.key
                  ? "bg-surface-2 text-ink"
                  : "text-muted hover:text-ink",
              )}
            >
              {showExplorer ? (tab.key === "html" ? "index.html" : tab.key === "css" ? "styles.css" : "script.js") : tab.label}
            </button>
          ))}
          {dirty ? (
            <span className="ml-1.5 font-mono text-[9px] uppercase tracking-[0.06em] text-highlight">
              belum dijalankan
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {allowSave ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={loadProject}
                disabled={!saved}
                title={saved ? "Muat proyek dari browser ini" : "Belum ada proyek tersimpan"}
              >
                Muat
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={saveProject}>
                <Save aria-hidden="true" />
                Simpan
              </Button>
            </>
          ) : null}
          {onExternalSave ? (
            <Button type="button" variant="ghost" size="sm" onClick={onExternalSave}>
              <Save aria-hidden="true" />
              Simpan WebKu
            </Button>
          ) : null}
          <Button type="button" variant="secondary" size="sm" onClick={reset}>
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
          <Button type="button" size="sm" onClick={run} className="min-w-20 font-semibold shadow-sm ring-1 ring-accent/50">
            <Play aria-hidden="true" />
            Run
          </Button>
        </div>
      </div> : null}

      <div
        ref={splitGridRef}
        className={cn(
          "relative grid min-h-0 grid-cols-1",
          !ideMode && "lg:grid-cols-2",
          ideMode && previewVisible && "lg:grid-cols-[var(--ide-split)_minmax(0,1fr)]",
          ideMode && !previewVisible && "lg:grid-cols-1",
          fillHeight && "flex-1",
          !fillHeight && "auto-rows-min",
        )}
        style={{ "--ide-split": `${splitPercent}%` } as React.CSSProperties}
      >
        <div
          id="editor-panel"
          role="tabpanel"
            aria-labelledby={activeDescriptor?.id}
          className={cn(
            "min-w-0 border-b border-line lg:border-b-0 lg:border-r",
            fillHeight ? "h-full min-h-0" : editorHeight,
            mobileView === "preview" ? "hidden lg:block" : "block",
          )}
        >
          <MonacoEditor
            height="100%"
            language={activeLanguage}
            path={`learncode-webku-${activeTab}`}
            value={((editorFiles as PlaygroundFiles & Record<string, string>)[activeTab] ?? "").startsWith("data:") ? "// Aset biner — impor ulang file ZIP untuk menggantinya." : (editorFiles as PlaygroundFiles & Record<string, string>)[activeTab] ?? ""}
            onChange={(value) => {
              const next = { ...editorFiles, [activeTab]: value ?? "" };
              setFiles(next);
              onFilesChange?.(next);
            }}
            beforeMount={(monaco) => defineThemes(monaco)}
            theme={monacoTheme === "dark" ? "learncode-dark" : "learncode-light"}
            onMount={(editor) => {
              editorRef.current = editor;
              cursorSubscriptionRef.current?.dispose();
              cursorSubscriptionRef.current = editor.onDidChangeCursorPosition(({ position }) => {
                onCursorPosition?.({ line: position.lineNumber, column: position.column });
              });
              const position = editor.getPosition();
              if (position) onCursorPosition?.({ line: position.lineNumber, column: position.column });
            }}
            loading={
              <div className="flex h-full items-center justify-center bg-code-bg">
                <LoadingIndicator label="Memuat editor…" className="font-mono text-[11px] uppercase tracking-[0.1em]" />
              </div>
            }
            options={{
              minimap: { enabled: ideMode, scale: 0.8, showSlider: "mouseover" },
              readOnly: activeFileReadOnly,
              fontSize: 13,
              fontFamily:
                '"JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace',
              lineNumbers: "on",
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
              wordWrap: "on",
              padding: { top: 12, bottom: 12 },
              renderLineHighlight: "line",
              smoothScrolling: true,
              cursorBlinking: "smooth",
              ariaLabel: `Editor kode ${activeTab.toUpperCase()}`,
            }}
        />
        </div>

        {previewVisible ? <div className={cn(
          "min-w-0 min-h-0 flex-col",
          mobileView === "code" ? "hidden lg:flex" : "flex",
        )}>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-3 py-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Preview · tersandbox</span>
            <div className="flex items-center gap-1">
              {errorCount > 0 ? (
                <span className="mr-1 flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.06em] text-danger">
                  <AlertTriangle className="size-3" aria-hidden="true" />{errorCount}
                </span>
              ) : null}
              {([
                ["mobile", Smartphone, "Preview HP"],
                ["tablet", Tablet, "Preview tablet"],
                ["desktop", Monitor, "Preview desktop"],
              ] as const).map(([device, Icon, label]) => (
                <Button
                  key={device}
                  type="button"
                  variant={previewDevice === device ? "secondary" : "ghost"}
                  size="icon-sm"
                  aria-label={label}
                  aria-pressed={previewDevice === device}
                  title={label}
                  onClick={() => setPreviewDevice(device)}
                >
                  <Icon aria-hidden="true" />
                </Button>
              ))}
            </div>
          </div>
          <div className={cn(
            "flex min-w-0 items-stretch justify-center overflow-auto bg-surface-2 p-2 sm:p-3",
            fillHeight ? "min-h-0 flex-1" : editorHeight,
          )}>
            <div
              className="relative h-full min-h-0 overflow-hidden rounded-[5px] border border-line bg-white shadow-sm transition-[width] duration-200"
              style={{
                width: previewDevice === "mobile" ? "390px" : previewDevice === "tablet" ? "768px" : "100%",
                maxWidth: "100%",
              }}
            >
              <iframe
                key={iframeKey}
                ref={iframeRef}
                title={`Preview ${previewDevice} kode HTML, CSS, dan JavaScript`}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                srcDoc={srcDoc}
                onLoad={() => setPreviewLoading(false)}
                className={cn("h-full w-full border-0 transition-opacity duration-300", previewLoading ? "opacity-0" : "opacity-100")}
              />
              {previewLoading ? <div role="status" className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-surface/95 text-xs text-muted"><Play className="size-4 animate-pulse text-accent-text" />Menjalankan…</div> : null}
              {!previewLoading && previewError ? <div role="alert" className="absolute inset-x-3 bottom-3 z-10 rounded-md border border-danger/30 bg-surface/95 p-3 text-xs shadow-lg"><p className="mb-2 flex items-center gap-2 font-semibold text-danger"><AlertTriangle className="size-4 shrink-0" />Preview mengalami error</p><pre className="max-h-24 overflow-auto whitespace-pre-wrap break-words text-[10px] text-ink-soft">{previewError}</pre>{onFixWithAi ? <Button type="button" size="sm" className="mt-2" onClick={() => onFixWithAi(previewError)}>Perbaiki dengan AI</Button> : null}</div> : null}
            </div>
          </div>
        </div> : null}
        {ideMode && previewVisible ? (
          <button
            type="button"
            role="separator"
            aria-label="Ubah lebar editor dan preview"
            aria-orientation="vertical"
            onPointerDown={(event) => { draggingSplitRef.current = true; event.currentTarget.setPointerCapture(event.pointerId); }}
            onPointerMove={(event) => {
              if (!draggingSplitRef.current || !splitGridRef.current) return;
              const bounds = splitGridRef.current.getBoundingClientRect();
              setSplitPercent(Math.max(25, Math.min(75, ((event.clientX - bounds.left) / bounds.width) * 100)));
            }}
            onPointerUp={() => { draggingSplitRef.current = false; }}
            className="absolute inset-y-0 z-10 hidden w-1 -translate-x-1/2 cursor-col-resize touch-none bg-transparent hover:bg-accent/50 lg:block"
            style={{ left: `${splitPercent}%` }}
          />
        ) : null}
      </div>

      {showConsolePanel ? <div className={cn(
        "flex flex-col border-t border-line bg-surface-2/60",
        fillHeight ? "min-h-24 max-h-[60dvh] shrink-0" : "",
        mobileView === "preview" ? "hidden lg:flex" : "flex",
      )} style={fillHeight ? { height: consoleHeight } : undefined}>
        {ideMode ? <button type="button" aria-label="Ubah tinggi Console" onPointerDown={() => setResizingConsole(true)} className="h-1 shrink-0 cursor-row-resize touch-none bg-transparent hover:bg-accent/50" /> : null}
        <div className="flex shrink-0 items-center justify-between px-3 py-1.5">
          <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
            <Terminal className="size-3" aria-hidden="true" />
            Console
            {entries.length > 0 ? ` · ${entries.length}` : ""}
          </span>
          <button
            type="button"
            onClick={() => setEntries([])}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.06em] text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text disabled:opacity-40"
          >
            <Trash2 className="size-3" aria-hidden="true" />
            Bersihkan
          </button>
        </div>
        <div
          role="log"
          aria-live="polite"
          aria-label="Keluaran console"
          className={cn(
            "overflow-y-auto border-t border-line bg-code-bg px-3 py-2 font-mono text-[11px] leading-relaxed",
            fillHeight ? "min-h-0 flex-1" : "max-h-24 min-h-[3.25rem]",
          )}
        >
          {entries.length === 0 ? (
            <p className="text-muted">
              Console kosong. Gunakan <span className="text-ink-soft">console.log()</span> untuk
              melihat nilai.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {entries.map((entry, index) => (
                <li
                  key={`${entry.time}-${index}`}
                  className={cn(
                    "flex gap-2",
                    entry.level === "error"
                      ? "text-danger"
                      : entry.level === "warn"
                        ? "text-highlight"
                        : "text-ink-soft",
                  )}
                >
                  <span className="shrink-0 uppercase text-muted/70">{entry.level}</span>
                  <span className="break-words whitespace-pre-wrap">{entry.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div> : null}

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
