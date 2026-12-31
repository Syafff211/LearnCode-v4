import Link from "next/link";
import { ArrowRight, Clock3, Layers3 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { CourseSummary } from "@/lib/data/types";
import { formatDuration } from "@/lib/utils";

type CourseBrand = {
  label: string;
  mark: "shield-5" | "shield-3" | "js";
  color: string;
  surface: string;
};

const courseBrands: Record<string, CourseBrand> = {
  "html-fundamentals": {
    label: "HTML5",
    mark: "shield-5",
    color: "text-[#e34f26] dark:text-[#ff8b68]",
    surface: "bg-[#fff1e8] dark:bg-[#3a241d]",
  },
  "css-fundamentals": {
    label: "CSS3",
    mark: "shield-3",
    color: "text-[#1572b6] dark:text-[#78bdff]",
    surface: "bg-[#eaf4ff] dark:bg-[#1c2d40]",
  },
  "javascript-fundamentals": {
    label: "JavaScript",
    mark: "js",
    color: "text-[#171717] dark:text-[#f7df1e]",
    surface: "bg-[#f7df1e] dark:bg-[#37321b]",
  },
};

function CourseMark({ brand, compact }: { brand: CourseBrand; compact: boolean }) {
  const size = compact ? "size-12" : "size-[4.5rem]";

  if (brand.mark === "js") {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex ${size} shrink-0 items-end justify-end rounded-[10px] p-2.5 font-mono text-[1.3rem] font-black leading-none tracking-[-0.1em] ${brand.surface} ${brand.color}`}
      >
        JS
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${size} shrink-0 items-center justify-center rounded-[10px] p-2 ${brand.surface} ${brand.color}`}
    >
      <svg viewBox="0 0 64 64" className="size-full" fill="none">
        <path d="M8 5h48l-4.2 46.2L32 59 12.2 51.2 8 5Z" fill="currentColor" />
        <text
          x="32"
          y="43"
          textAnchor="middle"
          fill="white"
          fontFamily="Arial, sans-serif"
          fontSize="34"
          fontWeight="700"
        >
          {brand.mark === "shield-5" ? "5" : "3"}
        </text>
      </svg>
    </span>
  );
}

export function CourseCard({ course, compact = false }: { course: CourseSummary; compact?: boolean }) {
  const brand = courseBrands[course.slug] ?? {
    label: "Web",
    mark: "js" as const,
    color: "text-accent-text",
    surface: "bg-accent-soft",
  };

  return (
    <Link
      href={`/courses/${course.slug}`}
      className={`course-card group flex h-full flex-col rounded-[10px] border border-line bg-surface p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:p-5 ${compact ? "" : "sm:p-6"}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Jalur {String(course.position).padStart(2, "0")}
        </span>
        <Badge variant="outline">{course.level}</Badge>
      </div>

      <div className={`flex items-center gap-3 ${compact ? "mt-4" : "mt-6 sm:gap-4"}`}>
        <CourseMark brand={brand} compact={compact} />
        <div className="min-w-0">
          <p className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${brand.color}`}>
            {brand.label}
          </p>
          <h3 className={`mt-1 font-display leading-tight tracking-[-0.02em] text-ink ${compact ? "text-lg" : "text-xl sm:text-[1.4rem]"}`}>
            {course.title}
          </h3>
        </div>
      </div>

      <p className={`mt-3 text-sm leading-relaxed text-muted ${compact ? "line-clamp-2" : "min-h-10 line-clamp-2"}`}>
        {course.tagline}
      </p>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" aria-hidden="true" />
            {formatDuration(course.durationMinutes)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Layers3 className="size-3.5" aria-hidden="true" />
            {course.lessons.length} lesson
          </span>
        </div>
        <span className="course-arrow inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-accent-text">
          <span>{compact ? "Lihat" : "Buka kursus"}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
