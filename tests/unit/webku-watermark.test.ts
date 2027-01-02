import { describe, expect, it } from "vitest";

import { injectLearnCodeWatermark } from "@/lib/webku-watermark";

describe("LearnCode free-plan deployment watermark", () => {
  it("adds a small fixed label to copied static HTML payloads", () => {
    const source = "<!doctype html><html><body><main>Original</main></body></html>";
    const payload = [{ file: "index.html", data: source, encoding: "utf-8" }];
    expect(injectLearnCodeWatermark(payload)).toBe(true);
    expect(payload[0]?.data).toContain("Dibuat di LearnCode");
    expect(payload[0]?.data).toContain("position:fixed");
    expect(source).not.toContain("Dibuat di LearnCode");
  });

  it("decorates every independent HTML page without rewriting non-HTML sources", () => {
    const payload = [
      { file: "index.html", data: "<html><body>Home</body></html>", encoding: "utf-8" },
      { file: "about.html", data: "<html><body>About</body></html>", encoding: "utf-8" },
      { file: "script.js", data: "console.log('untouched')", encoding: "utf-8" },
    ];
    expect(injectLearnCodeWatermark(payload)).toBe(true);
    expect(payload[0]?.data).toContain("Dibuat di LearnCode");
    expect(payload[1]?.data).toContain("Dibuat di LearnCode");
    expect(payload[2]?.data).toBe("console.log('untouched')");
  });

  it("supports common Next.js, SvelteKit, Astro and Nuxt root entry files", () => {
    for (const file of ["app/layout.tsx", "src/app/layout.tsx", "src/app.html", "src/layouts/Base.astro", "app.vue"]) {
      const payload = [{ file, data: file.endsWith(".tsx") ? "<html><body>{children}</body></html>" : file.endsWith(".vue") ? "<template><NuxtPage /></template>" : "<html><body><!--app--></body></html>", encoding: "utf-8" }];
      expect(injectLearnCodeWatermark(payload), file).toBe(true);
      expect(payload[0]?.data).toContain("data-learncode-watermark");
    }
  });

  it("does not duplicate a watermark and reports unsupported source layouts", () => {
    const marked = [{ file: "index.html", data: "<div data-learncode-watermark=\"true\">Dibuat di LearnCode</div>", encoding: "utf-8" }];
    expect(injectLearnCodeWatermark(marked)).toBe(true);
    expect(marked[0]?.data.match(/data-learncode-watermark/g)).toHaveLength(1);
    expect(injectLearnCodeWatermark([{ file: "app/page.tsx", data: "export default function Page() { return <main /> }", encoding: "utf-8" }])).toBe(false);
  });
});
