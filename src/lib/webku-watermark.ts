export type DeploymentTextFile = { file: string; data: string; encoding: string };

const watermark = `<div data-learncode-watermark="true" aria-label="Dibuat di LearnCode" style="position:fixed;right:8px;bottom:8px;z-index:2147483000;pointer-events:none;padding:3px 7px;border-radius:4px;background:rgba(20,25,22,.72);color:#fff;font:10px/1.35 system-ui,sans-serif;letter-spacing:.01em;opacity:.78">Dibuat di LearnCode</div>`;
const watermarkJsx = `<div data-learncode-watermark="true" aria-label="Dibuat di LearnCode" style={{ position: "fixed", right: 8, bottom: 8, zIndex: 2147483000, pointerEvents: "none", padding: "3px 7px", borderRadius: 4, background: "rgba(20,25,22,.72)", color: "#fff", font: "10px/1.35 system-ui,sans-serif", letterSpacing: ".01em", opacity: .78 }}>Dibuat di LearnCode</div>`;

function beforeClose(source: string, closingTag: string, content: string): string | null {
  if (source.includes("data-learncode-watermark")) return source;
  const closing = new RegExp(`<\\/${closingTag}\\s*>`, "i");
  if (!closing.test(source)) return null;
  return source.replace(closing, `${content}</${closingTag}>`);
}

function injectHtml(source: string): string | null {
  if (source.includes("data-learncode-watermark")) return source;
  const body = beforeClose(source, "body", watermark);
  return body ?? `${source}${watermark}`;
}

function isNextRootLayout(path: string) {
  return /^(?:src\/)?app\/layout\.(?:tsx|jsx|js|mjs)$/.test(path) || /^(?:src\/)?pages\/_document\.(?:tsx|jsx|js)$/.test(path);
}

function isSvelteDocument(path: string) {
  return /^(?:src\/)?app\.html$/.test(path);
}

function isAstroLayout(path: string) {
  return /^(?:src\/)?(?:layouts|pages)\/.+\.astro$/.test(path);
}

function isNuxtRoot(path: string) {
  return /^(?:src\/)?app\.vue$/.test(path);
}

/** Mutates only the copied Vercel deployment payload, never the saved project. */
export function injectLearnCodeWatermark(files: DeploymentTextFile[]): boolean {
  let inserted = false;
  for (const file of files) {
    if (file.encoding !== "utf-8" || typeof file.data !== "string") continue;
    if (/\.html?$/i.test(file.file)) {
      const next = injectHtml(file.data);
      if (next !== null) {
        file.data = next;
        // Existing markers indicate this copy was already decorated, which is still supported.
        inserted = true;
      }
      continue;
    }
    if (isNextRootLayout(file.file)) {
      const next = beforeClose(file.data, "body", watermarkJsx);
      if (next !== null) {
        file.data = next;
        inserted = true;
      }
      continue;
    }
    if (isSvelteDocument(file.file)) {
      const next = beforeClose(file.data, "body", watermark);
      if (next !== null) {
        file.data = next;
        inserted = true;
      }
      continue;
    }
    if (isAstroLayout(file.file)) {
      const next = beforeClose(file.data, "body", watermark);
      if (next !== null) {
        file.data = next;
        inserted = true;
      }
      continue;
    }
    if (isNuxtRoot(file.file) && file.data.includes("</template>")) {
      const next = file.data.includes("data-learncode-watermark")
        ? file.data
        : file.data.replace(/<\/template\s*>/i, `${watermark}</template>`);
      file.data = next;
      inserted = true;
    }
  }
  return inserted;
}
