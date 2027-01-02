export const WEBKU_PROJECT_FORMAT = "webku-project-v1" as const;
export const WEBKU_PROJECT_MAX_FILES = 100;
export const WEBKU_PROJECT_MAX_BYTES = 2_500_000;
export const WEBKU_PROJECT_MAX_FILE_BYTES = 1_000_000;

export type WebkuProject = {
  format: typeof WEBKU_PROJECT_FORMAT;
  files: Record<string, string>;
  /** Kept only for saved drafts that used the original three-buffer editor. */
  legacy?: boolean;
};

const legacyNames: Record<string, string> = {
  html: "index.html",
  css: "styles.css",
  js: "script.js",
};

/** Reject paths that could escape the deployment root or overwrite platform files. */
export function normalizeWebkuPath(input: string): string | null {
  const path = input.trim().replace(/\\/g, "/");
  if (!path || path.length > 180 || path.startsWith("/") || /^[a-z]+:/i.test(path)) return null;
  const parts = path.split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) return null;
  if (parts.some((part) => !/^[\p{L}\p{N}_@.+-]+$/u.test(part))) return null;
  if (parts.some((part) => ["node_modules", ".git", ".vercel"].includes(part.toLowerCase()))) return null;
  const filename = (parts.at(-1) ?? "").toLowerCase();
  if ((filename === ".env" || filename.startsWith(".env.")) && ![".env.example", ".env.sample", ".env.template"].includes(filename)) return null;
  return parts.join("/");
}

export type WebkuEditorFiles = { html: string; css: string; js: string; [path: string]: string };

export function toWebkuEditorFiles(value: unknown): WebkuEditorFiles | null {
  const project = parseWebkuProject(value);
  if (!project) return null;
  const files = project.files;
  const editorFiles: WebkuEditorFiles = {
    html: files["index.html"] ?? "",
    css: files["styles.css"] ?? "",
    js: files["script.js"] ?? "",
  };
  for (const [path, content] of Object.entries(files)) {
    if (!["index.html", "styles.css", "script.js"].includes(path)) editorFiles[path] = content;
  }
  return editorFiles;
}

export function fromWebkuEditorFiles(value: unknown): WebkuProject | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (!["html", "css", "js"].every((key) => typeof record[key] === "string")) return null;
  const files: Record<string, unknown> = {};
  if ((record.html as string).length) files["index.html"] = record.html;
  if ((record.css as string).length) files["styles.css"] = record.css;
  if ((record.js as string).length) files["script.js"] = record.js;
  for (const [path, content] of Object.entries(record)) {
    if (!["html", "css", "js"].includes(path)) files[path] = content;
  }
  return parseWebkuProject({ format: WEBKU_PROJECT_FORMAT, files });
}

export function parseWebkuProject(value: unknown): WebkuProject | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  let rawFiles: Record<string, unknown>;

  let legacy = false;
  if (record.format === WEBKU_PROJECT_FORMAT && record.files && typeof record.files === "object" && !Array.isArray(record.files)) {
    rawFiles = record.files as Record<string, unknown>;
    legacy = record.legacy === true;
  } else if (["html", "css", "js"].every((key) => typeof record[key] === "string")) {
    // Existing WebKu drafts are transparently migrated when loaded or saved.
    rawFiles = Object.fromEntries(Object.entries(legacyNames).map(([oldName, newName]) => [newName, record[oldName]]));
    legacy = true;
  } else {
    return null;
  }

  const entries = Object.entries(rawFiles);
  if (!entries.length || entries.length > WEBKU_PROJECT_MAX_FILES) return null;
  const files: Record<string, string> = {};
  let totalBytes = 0;
  for (const [rawPath, content] of entries) {
    const path = normalizeWebkuPath(rawPath);
    if (!path || typeof content !== "string" || Object.hasOwn(files, path)) return null;
    if (!content.startsWith("data:") && /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(content)) return null;
    const bytes = new TextEncoder().encode(content).byteLength;
    if (bytes > WEBKU_PROJECT_MAX_FILE_BYTES) return null;
    totalBytes += bytes;
    if (totalBytes > WEBKU_PROJECT_MAX_BYTES) return null;
    files[path] = content;
  }
  if (!files["index.html"]?.trim() && !files["package.json"] && !files["vercel.json"]) return null;
  return { format: WEBKU_PROJECT_FORMAT, files, ...(legacy ? { legacy: true } : {}) };
}

export function inferVercelFramework(project: WebkuProject): string | null {
  let manifest: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(project.files["package.json"] ?? "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) manifest = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  const dependencies = {
    ...(manifest.dependencies as Record<string, unknown> | undefined),
    ...(manifest.devDependencies as Record<string, unknown> | undefined),
  };
  if ("next" in dependencies) return "nextjs";
  if ("astro" in dependencies) return "astro";
  if ("nuxt" in dependencies) return "nuxtjs";
  if ("@sveltejs/kit" in dependencies) return "sveltekit";
  if ("@remix-run/react" in dependencies || "@react-router/dev" in dependencies) return "remix";
  if ("vite" in dependencies) return "vite";
  if ("gatsby" in dependencies) return "gatsby";
  if ("@angular/core" in dependencies) return "angular";
  if ("vue" in dependencies) return "vue";
  return null;
}

export function isWebkuFullStackProject(project: WebkuProject): boolean {
  return Boolean(project.files["package.json"] || project.files["vercel.json"] || Object.keys(project.files).some((path) => path.startsWith("api/")));
}
