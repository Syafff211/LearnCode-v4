import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CourseCatalogBrowser } from "@/components/marketing/course-catalog-browser";
import type { CourseSummary } from "@/lib/data/types";

const courses: CourseSummary[] = [
  {
    id: "html-id",
    slug: "html-fundamentals",
    title: "HTML Fundamentals",
    tagline: "Strukturkan halaman web.",
    description: "Belajar struktur dokumen HTML dan elemen semantik.",
    level: "pemula",
    durationMinutes: 90,
    objectives: ["Membuat struktur halaman"],
    passingScore: 80,
    position: 1,
    lessons: [{
      id: "lesson-html",
      slug: "html-struktur",
      title: "Struktur HTML",
      summary: "Elemen dasar HTML.",
      estimatedMinutes: 10,
      position: 1,
    }],
    source: "content",
  },
  {
    id: "css-id",
    slug: "css-fundamentals",
    title: "CSS Fundamentals",
    tagline: "Atur tampilan halaman.",
    description: "Belajar styling dan layout dengan CSS.",
    level: "pemula",
    durationMinutes: 100,
    objectives: ["Mengatur layout"],
    passingScore: 80,
    position: 2,
    lessons: [],
    source: "content",
  },
];

describe("course catalog browser", () => {
  it("renders accessible search, technology filters, live result count, and course cards", () => {
    const html = renderToStaticMarkup(
      React.createElement(CourseCatalogBrowser, { courses }),
    );

    expect(html).toContain("Cari kursus");
    expect(html).toContain('type="search"');
    expect(html).toContain('aria-label="Filter teknologi"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Semua<\/button>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>HTML<\/button>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>CSS<\/button>/);
    expect(html).toContain('role="status" aria-live="polite"');
    expect(html).toContain("2 dari 2 kursus");
    expect(html).toContain("HTML Fundamentals");
    expect(html).toContain("CSS Fundamentals");
  });
});
