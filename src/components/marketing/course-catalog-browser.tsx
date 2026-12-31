"use client";

import * as React from "react";
import { Search, X } from "lucide-react";

import { CourseCard } from "@/components/marketing/course-card";
import type { CourseSummary } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const TECHNOLOGIES = ["HTML", "CSS", "JavaScript"] as const;
type Technology = (typeof TECHNOLOGIES)[number];

function getTechnology(course: CourseSummary): Technology | null {
  if (course.slug.startsWith("html-")) return "HTML";
  if (course.slug.startsWith("css-")) return "CSS";
  if (course.slug.startsWith("javascript-")) return "JavaScript";
  return null;
}

function matchesSearch(course: CourseSummary, query: string): boolean {
  if (!query) return true;
  const searchableText = [
    course.title,
    course.tagline,
    course.description,
    course.level,
    ...course.objectives,
    ...course.lessons.flatMap((lesson) => [lesson.title, lesson.summary]),
  ]
    .join(" ")
    .toLocaleLowerCase("id-ID");

  return searchableText.includes(query);
}

export function CourseCatalogBrowser({ courses }: { courses: CourseSummary[] }) {
  const [query, setQuery] = React.useState("");
  const [technology, setTechnology] = React.useState<Technology | null>(null);

  const visibleCourses = React.useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
    return courses.filter((course) => {
      const matchesTechnology = !technology || getTechnology(course) === technology;
      return matchesTechnology && matchesSearch(course, normalizedQuery);
    });
  }, [courses, query, technology]);

  return (
    <div>
      <div className="grid gap-3 rounded-[8px] border border-line bg-surface p-3 sm:grid-cols-[minmax(14rem,1fr)_auto] sm:items-center sm:p-4">
        <label className="relative block min-w-0">
          <span className="sr-only">Cari kursus</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari kursus atau topik…"
            className="h-10 w-full rounded-[6px] border border-line-strong bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
          />
        </label>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter teknologi">
          <button
            type="button"
            aria-pressed={technology === null}
            onClick={() => setTechnology(null)}
            className={cn(
              "min-h-9 rounded-[6px] border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text",
              technology === null
                ? "border-accent/40 bg-accent-soft text-accent-text"
                : "border-line bg-canvas text-ink-soft hover:bg-surface-2 hover:text-ink",
            )}
          >
            Semua
          </button>
          {TECHNOLOGIES.filter((entry) => courses.some((course) => getTechnology(course) === entry)).map((entry) => {
            const active = technology === entry;
            return (
              <button
                key={entry}
                type="button"
                aria-pressed={active}
                onClick={() => setTechnology(active ? null : entry)}
                className={cn(
                  "min-h-9 rounded-[6px] border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text",
                  active
                    ? "border-accent/40 bg-accent-soft text-accent-text"
                    : "border-line bg-canvas text-ink-soft hover:bg-surface-2 hover:text-ink",
                )}
              >
                {entry}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-xs text-muted" role="status" aria-live="polite" aria-atomic="true">
        {visibleCourses.length} dari {courses.length} kursus
      </p>

      {visibleCourses.length > 0 ? (
        <div className="mt-3 grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleCourses.map((course) => (
            <CourseCard key={course.slug} course={course} />
          ))}
        </div>
      ) : (
        <div className="mt-3 rounded-[8px] border border-dashed border-line-strong bg-surface px-5 py-10 text-center">
          <h3 className="text-sm font-semibold text-ink">Kursus tidak ditemukan</h3>
          <p className="mt-1 text-sm text-muted">Coba kata kunci atau teknologi lain.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setTechnology(null);
            }}
            className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-[6px] px-3 text-sm font-medium text-accent-text hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
          >
            <X className="size-4" aria-hidden="true" />
            Hapus filter
          </button>
        </div>
      )}
    </div>
  );
}
