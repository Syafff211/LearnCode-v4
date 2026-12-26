import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Award, BookOpen, CheckCircle2, Code2, Sparkles } from "lucide-react";

import { CourseCard } from "@/components/marketing/course-card";
import { HeroEditor } from "@/components/marketing/hero-editor";
import { IntroReplayButton, LandingIntroVideo } from "@/components/marketing/intro-video";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { getCatalogCourses } from "@/lib/data/courses";
import { resolveIntroVideoSource } from "@/lib/intro-video";
import { canonicalUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Belajar Coding dengan Praktik",
  description:
    "Bangun website sambil belajar HTML, CSS, dan JavaScript lewat lesson praktik, playground, quiz, dan AI Tutor.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Belajar Coding dengan Praktik",
    description:
      "Bangun website sambil belajar HTML, CSS, dan JavaScript lewat lesson praktik, playground, quiz, dan AI Tutor.",
    url: "/",
    type: "website",
    siteName: "LearnCode",
    locale: "id_ID",
  },
  twitter: {
    card: "summary",
    title: "Belajar Coding dengan Praktik",
    description:
      "Bangun website sambil belajar HTML, CSS, dan JavaScript lewat lesson praktik, playground, quiz, dan AI Tutor.",
  },
};

const skillPills = [
  { label: "HTML", dot: "bg-[#e34f26]" },
  { label: "CSS", dot: "bg-[#1572b6]" },
  { label: "JavaScript", dot: "bg-[#d8b913]" },
];

const learningSteps = [
  {
    number: "01",
    title: "Pahami",
    detail: "Materi ringkas, contoh jelas.",
    icon: BookOpen,
    accent: "bg-[#fff1e8] text-[#e34f26] dark:bg-[#3a241d] dark:text-[#ff8b68]",
  },
  {
    number: "02",
    title: "Praktik",
    detail: "Tulis kode, lihat hasilnya.",
    icon: Code2,
    accent: "bg-[#eaf4ff] text-[#1572b6] dark:bg-[#1c2d40] dark:text-[#78bdff]",
  },
  {
    number: "03",
    title: "Selesaikan",
    detail: "Quiz, lalu sertifikat.",
    icon: Award,
    accent: "bg-accent-soft text-accent-text",
  },
];

export default async function LandingPage() {
  const courses = await getCatalogCourses();
  const featured = courses.slice(0, 3);
  // Optional: NEXT_PUBLIC_INTRO_VIDEO_URL overrides the bundled public/intro.mp4.
  const introSrc = resolveIntroVideoSource(process.env.NEXT_PUBLIC_INTRO_VIDEO_URL);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": `${canonicalUrl("/")}#organization`,
              name: "LearnCode",
              url: canonicalUrl("/"),
            },
            {
              "@type": "WebSite",
              "@id": `${canonicalUrl("/")}#website`,
              name: "LearnCode",
              url: canonicalUrl("/"),
              inLanguage: "id-ID",
              publisher: { "@id": `${canonicalUrl("/")}#organization` },
            },
          ],
        }}
      />

      <section className="relative isolate overflow-hidden border-b border-line">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 -top-36 -z-10 size-[34rem] rounded-full bg-accent-soft/70 blur-3xl"
        />
        <div className="container-lc grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:py-16">
          <div className="relative z-10">
            <p className="eyebrow">Belajar frontend dengan praktik nyata</p>
            <h1 className="display-hero mt-4 max-w-[13ch]">
              Bangun website pertamamu.
            </h1>
            <p className="lead mt-5 max-w-[45ch]">
              Pelajari HTML, CSS, dan JavaScript sambil langsung melihat hasil kodemu.
              Mulai dari dasar, lanjut sesuai ritmemu.
            </p>

            <ul aria-label="Teknologi yang dipelajari" className="mt-5 flex flex-wrap gap-2">
              {skillPills.map(({ label, dot }) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/90 px-3 py-1.5 text-xs font-medium text-ink-soft"
                >
                  <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="justify-center">
                <Link href="/register">
                  Mulai Belajar
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="justify-center">
                <Link href="#kursus">Jelajahi Kursus</Link>
              </Button>
            </div>
            {introSrc ? (
              <div className="mt-3">
                <IntroReplayButton />
              </div>
            ) : null}
          </div>

          <div className="relative min-w-0 lg:-mr-3">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 -z-10 rounded-[18px] bg-gradient-to-br from-accent-soft/70 via-transparent to-[#fff1e8]/70 blur-xl dark:to-[#3a241d]/50"
            />
            <HeroEditor />
          </div>
        </div>
      </section>

      <section id="kursus" className="scroll-mt-20 border-b border-line bg-surface-2/25">
        <div className="container-lc py-10 sm:py-14 lg:py-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Pilih langkah pertamamu</p>
              <h2 className="display-section mt-2 max-w-[18ch]">Tiga fondasi untuk bikin web.</h2>
            </div>
            <Link
              href="/courses"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-text hover:underline"
            >
              Lihat semua kursus
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {featured.length > 0 ? (
            <div className="grid items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
              {featured.map((course) => (
                <CourseCard key={course.slug} course={course} compact />
              ))}
            </div>
          ) : (
            <p className="rounded-[8px] border border-dashed border-line-strong p-6 text-sm text-muted">
              Belum ada kursus.
            </p>
          )}
        </div>
      </section>

      <section id="praktik" className="border-b border-line">
        <div className="container-lc py-10 sm:py-14 lg:py-16">
          <div className="mb-6 max-w-xl">
            <p className="eyebrow">Cara belajar di LearnCode</p>
            <h2 className="display-section mt-2">Dari konsep sampai bisa.</h2>
          </div>
          <ol className="grid gap-3 md:grid-cols-3">
            {learningSteps.map(({ number, title, detail, icon: Icon, accent }) => (
              <li
                key={number}
                className="flex items-center gap-4 rounded-[9px] border border-line bg-surface p-4 sm:p-5"
              >
                <span className={`flex size-12 shrink-0 items-center justify-center rounded-[9px] ${accent}`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                    Langkah {number}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold text-ink">{title}</h3>
                  <p className="mt-0.5 text-xs text-muted">{detail}</p>
                </div>
                {number === "03" ? (
                  <CheckCircle2 className="ml-auto size-4 shrink-0 text-ok" aria-hidden="true" />
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-b border-line bg-accent text-accent-ink">
        <div className="container-lc py-10 sm:py-14 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-[1fr_0.8fr] lg:items-center lg:gap-12">
            <div>
              <span className="inline-flex size-10 items-center justify-center rounded-[8px] bg-white/10">
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.14em] text-accent-ink/70">
                Teman saat mentok
              </p>
              <h2 className="mt-2 max-w-[16ch] font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">
                Belajar sendiri, tapi nggak sendirian.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-accent-ink/80 sm:text-base">
                Tanyakan konsep, minta petunjuk, atau bahas kode dengan AI Tutor.
                Kamu tetap yang menulis dan menjalankan kodenya.
              </p>
              <Button
                asChild
                size="lg"
                className="mt-6 border-0 bg-[#f1eee5] text-[#1e4c3d] hover:bg-white"
              >
                <Link href="/ai-tutor">
                  Coba AI Tutor
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div className="rounded-[10px] border border-white/15 bg-black/10 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
                <p className="text-xs font-medium">AI Tutor</p>
                <span className="rounded-full bg-white/10 px-2 py-1 text-[10px] text-accent-ink/80">
                  Contoh tampilan
                </span>
              </div>
              <div className="mt-4 rounded-[8px] bg-white/10 p-3.5 sm:p-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-accent-ink/65">
                  Contoh pertanyaan
                </p>
                <p className="mt-2 text-sm leading-relaxed">
                  “Kenapa elemen ini tidak muncul di halaman?”
                </p>
              </div>
              <div className="mt-3 flex gap-3 rounded-[8px] bg-[#f1eee5] p-3.5 text-[#1e4c3d] sm:p-4">
                <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p className="text-xs leading-relaxed">
                  Dapatkan penjelasan konsep dan petunjuk bertahap untuk membantumu mencari jawabannya.
                </p>
              </div>
              <p className="mt-3 text-[10px] text-accent-ink/65">
                Contoh tampilan · AI Tutor tidak menjalankan kode.
              </p>
            </div>
          </div>
        </div>
      </section>

      {introSrc ? <LandingIntroVideo src={introSrc} /> : null}
    </>
  );
}
