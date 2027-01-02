import { describe, expect, it } from "vitest";

import { WEBKU_TEMPLATE_CATALOG } from "@/lib/webku-template-catalog";
import { getWebkuTemplate } from "@/lib/webku-templates";

describe("premium WebKu templates", () => {
  it("provides the five requested template categories", () => {
    expect(WEBKU_TEMPLATE_CATALOG.map((item) => item.title)).toEqual([
      "Portofolio", "Undangan", "Link bio", "Landing page", "Profil kelas",
    ]);
  });

  it.each(WEBKU_TEMPLATE_CATALOG.map(({ id }) => id))("builds responsive %s files without external imagery", (id) => {
    const project = getWebkuTemplate(id);
    expect(project?.files["index.html"]).toContain("name=\"viewport\"");
    expect(project?.files["index.html"]).toContain("styles.css");
    expect(project?.files["styles.css"]).toContain("@media(max-width:");
    expect(project?.files["styles.css"]).not.toMatch(/url\([^)]*\.(?:png|jpe?g|webp|gif)/i);
    expect(project?.files["index.html"]).not.toMatch(/<img\b/i);
    expect(project?.files["script.js"]).toBeTruthy();
  });
});
