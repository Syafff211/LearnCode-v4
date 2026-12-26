import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Award, BookOpen, CheckCircle2, Clock3, Code2, Layers3 } from "lucide-react";

import { CourseCard } from "@/components/marketing/course-card";
import { JsonLd } from "@/components/seo/json-ld";
import { getCatalogCourses } from "@/lib/data/courses";
import { canonicalUrl } from "@/lib/seo";
import { formatDuration } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Katalog kursus",
  description:
    "Kursus HTML, CSS, dan JavaScript dengan lesson praktik, quiz, dan sertifikat yang dapat diverifikasi.",
  alternates: { canonical: "/courses" },
  openGraph: {
    title: "Katalog kursus LearnCode",
    description:
      "Kursus HTML, CSS, dan JavaScript dengan lesson praktik, quiz, dan sertifikat yang dapat diverifikasi.",
    url: "/courses",
    type: "website",
    siteName: "LearnCode",
    locale: "id_ID",
  },
  twitter: {
    card: "summary",
    title: "Katalog kursus LearnCode",
    description:
      "Kursus HTML, CSS, dan JavaScript dengan lesson praktik, quiz, dan sertifikat yang dapat diverifikasi.",
  },
};

export default async function CoursesPage() {
  const courses = await getCatalogCourses();
  const totalLessons = courses.reduce((total, course) => total + course.lessons.length, 0);
  const totalMinutes = courses.reduce((total, course) => total + course.durationMinutes, 0);

  const summary = [
    { label: "Kursus", value: courses.length, icon: BookOpen },
    { label: "Lesson", value: totalLessons, icon: Layers3 },
    { label: "Total belajar", value: formatDuration(totalMinutes), icon: Clock3 },
  ];

  const steps = [
    { label: "Pahami", detail: "Konsep inti", icon: BookOpen },
    { label: "Praktik", detail: "Langsung di browser", icon: Code2 },
    { label: "Selesaikan", detail: "Quiz & sertifikat", icon: Award },
  ];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Katalog kursus LearnCode",
          itemListElement: courses.map((course, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: {
              "@type": "Course",
              name: course.title,
              description: course.description,
              url: canonicalUrl(`/courses/${course.slug}`),
              provider: { "@type": "Organization", name: "LearnCode", url: canonicalUrl("/") },
            },
          })),
        }}
      />

      <section className="relative isolate overflow-hidden border-b border-line">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 -z-10 size-[28rem] rounded-full bg-accent-soft/70 blur-3xl"
        />
        <div className="container-lc py-10 sm:py-14 lg:py-16">
          <nav aria-label="Breadcrumb" className="mb-7">
            <ol className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
              <li><Link href="/" className="hover:text-ink">Beranda</Link></li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-ink">Kursus</li>
            </ol>
          </nav>

          <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="eyebrow">Katalog kursus</p>
              <h1 className="display-section mt-3 max-w-[17ch]">
                Belajar web, langkah demi langkah.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                HTML untuk struktur, CSS untuk tampilan, JavaScript untuk interaksi.
                Pilih kursus dan langsung praktik.
              </p>

              <ol aria-label="Urutan jalur belajar" className="mt-6 flex flex-wrap items-center gap-2">
                {courses.map((course, index) => (
                  <li key={course.slug} className="flex items-center gap-2">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
                    >
                      <span className="font-mono text-[10px] text-muted">0{index + 1}</span>
                      {course.title.replace(" Fundamentals", "")}
                    </Link>
                    {index < courses.length - 1 ? (
                      <ArrowRight className="size-3.5 text-muted" aria-hidden="true" />
                    ) : null}
                  </li>
                ))}
              </ol>
            </div>

            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-[0.8fr_0.8fr_1.4fr] sm:gap-3 lg:w-[24rem]">
              {summary.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className={`${label === "Total belajar" ? "col-span-2 sm:col-span-1" : ""} rounded-[8px] border border-line bg-surface/80 p-3 sm:p-4`}
                >
                  <Icon className="size-4 text-accent-text" aria-hidden="true" />
                  <dt className="mt-3 text-[11px] text-muted sm:text-xs">{label}</dt>
                  <dd
                    className={`mt-0.5 font-display font-semibold text-ink ${
                      label === "Total belajar"
                        ? "whitespace-nowrap text-lg sm:text-xl"
                        : "text-xl sm:text-2xl"
                    }`}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="container-lc py-9 sm:py-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Pilih jalurmu</p>
            <h2 className="display-title mt-1">Kursus tersedia</h2>
          </div>
          <span className="text-xs text-muted">Pilih kartu untuk melihat detail</span>
        </div>

        <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.slug} course={course} />
          ))}
        </div>
      </section>

      <section className="border-t border-line bg-surface/40">
        <div className="container-lc py-8 sm:py-10">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Cara belajar</p>
              <h2 className="display-title mt-1">Singkat, praktik, terarah</h2>
            </div>
            <p className="hidden text-sm text-muted sm:block">Progress tersimpan di akunmu.</p>
          </div>

          <ol className="grid gap-3 sm:grid-cols-3">
            {steps.map(({ label, detail, icon: Icon }, index) => (
              <li key={label} className="flex items-center gap-3 rounded-[8px] border border-line bg-surface p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-text">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    <span className="mr-1.5 font-mono text-[10px] text-muted">0{index + 1}</span>
                    {label}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{detail}</p>
                </div>
                {index === steps.length - 1 ? (
                  <CheckCircle2 className="ml-auto size-4 text-ok" aria-hidden="true" />
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
