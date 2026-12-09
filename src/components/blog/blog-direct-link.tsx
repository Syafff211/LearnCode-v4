"use client";

import { ArrowUpRight } from "lucide-react";
import { usePathname } from "next/navigation";

import {
  HILLTOPADS_DIRECT_LINK_URL,
  HILLTOPADS_DIRECT_LINK_ZONE_ID,
  HILLTOPADS_REFERRER_POLICY,
  isBlogAdsRoute,
} from "@/lib/blog-ads";
import { cn } from "@/lib/utils";

export function BlogDirectLink({ className }: { className?: string }) {
  const pathname = usePathname();

  if (!isBlogAdsRoute(pathname)) return null;

  return (
    <aside
      aria-label="Tautan sponsor"
      data-hilltopads-direct-link={HILLTOPADS_DIRECT_LINK_ZONE_ID}
      className={cn("mx-auto w-full max-w-[728px]", className)}
    >
      <a
        href={HILLTOPADS_DIRECT_LINK_URL}
        target="_blank"
        rel="noopener sponsored"
        referrerPolicy={HILLTOPADS_REFERRER_POLICY}
        data-hilltopads-zone={HILLTOPADS_DIRECT_LINK_ZONE_ID}
        className="group flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-line bg-surface px-4 py-3 transition-colors hover:border-line-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 rounded-[4px] border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Sponsor
          </span>
          <p className="min-w-0 text-xs leading-relaxed text-ink-soft sm:text-sm">
            <span className="font-medium text-ink">
              Rekomendasi Mitra LearnCode
            </span>
            <span className="hidden text-muted sm:inline"> · </span>
            <span className="block text-muted sm:inline">
              Lihat penawaran pilihan untuk mendukung artikel gratis tetap berjalan.
            </span>
          </p>
        </div>
        <span className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-[5px] border border-accent/25 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent-text transition-colors group-hover:bg-accent group-hover:text-accent-ink">
          Buka Penawaran
          <ArrowUpRight
            className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </span>
      </a>
    </aside>
  );
}
