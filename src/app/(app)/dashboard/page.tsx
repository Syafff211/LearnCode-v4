import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  Code2,
  FileQuestion,
  GraduationCap,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { requireProfile } from "@/lib/auth";
import { getDashboardData } from "@/lib/data/learning";
import type { RecentActivity } from "@/lib/data/types";
import { formatDate, formatScore, formatShortDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
};

function todayLabel(): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

function ActivityRow({ activity }: { activity: RecentActivity }) {
  if (activity.type === "lesson_completed") {
    return (
      <li className="flex gap-3 py-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface">
          <Check className="size-3.5 text-ok" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug text-ink">
            <Link href={`/learn/${activity.lessonSlug}`} className="hover:underline">
              {activity.lessonTitle}
            </Link>
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {activity.courseTitle} · {formatShortDate(activity.at)}
          </p>
        </div>
      </li>
    );
  }
  if (activity.type === "quiz_attempt") {
    return (
      <li className="flex gap-3 py-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface">
          <FileQuestion className="size-3.5 text-accent-text" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug text-ink">
            Quiz {activity.quizTitle} — {activity.score}%{" "}
            <span className={activity.passed ? "text-ok" : "text-highlight"}>
              ({activity.passed ? "lulus" : "belum lulus"})
            </span>
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {activity.courseTitle} · {formatShortDate(activity.at)}
          </p>
        </div>
      </li>
    );
  }
  return (
    <li className="flex gap-3 py-3">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface">
        <Award className="size-3.5 text-accent-text" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug text-ink">
          <Link href={`/certificates/${activity.certificateNumber}`} className="hover:underline">
            Sertifikat diterbitkan
          </Link>
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {activity.courseTitle} · {formatShortDate(activity.at)}
        </p>
      </div>
    </li>
  );
}

export default async function DashboardPage() {
  const { user, profile } = await requireProfile("/dashboard");
  const data = await getDashboardData(user.id);
  const firstName = (profile.full_name || user.email?.split("@")[0] || "Pelajar").split(" ")[0];
  const hasAnyProgress = data.inProgress.length > 0 || data.completed.length > 0;
  const activeCourses = data.inProgress;
  const coursesStarted = data.courses.filter(
    (course) => course.completedCount > 0 || course.attemptsCount > 0 || course.certificate,
  ).length;
  const lessonsCompleted = data.courses.reduce((total, course) => total + course.completedCount, 0);
  const totalLessons = data.courses.reduce((total, course) => total + course.totalLessons, 0);
  const recommendedCourse = data.recommended
    ? data.courses.find((course) => course.course.title === data.recommended?.context)
    : undefined;
  const stats = [
    { label: "Kursus dipelajari", value: coursesStarted, detail: "kursus dimulai", icon: BookOpen },
    { label: "Lesson selesai", value: lessonsCompleted, detail: `dari ${totalLessons} lesson`, icon: Check },
    { label: "Kursus selesai", value: data.completed.length, detail: "siap jadi sertifikat", icon: GraduationCap },
    { label: "Sertifikat", value: data.certificates.length, detail: "terbit di akunmu", icon: Award },
  ];

  return (
    <div className="container-lc py-8 sm:py-10 lg:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Dashboard · {todayLabel()}</p>
          <h1 className="display-section mt-2">Selamat datang, {firstName}</h1>
          <p className="mt-2 text-sm text-muted">
            {hasAnyProgress
              ? "Pertahankan momentum belajarmu dan lanjutkan dari langkah terakhir."
              : "Mulai belajar hari ini. Progress dan pencapaianmu akan tersimpan di sini."}
          </p>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link href="/courses">
            <BookOpen aria-hidden="true" />
            Jelajahi kursus
          </Link>
        </Button>
      </div>

      <section aria-label="Ringkasan belajar" className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon }) => (
          <div key={label} className="flex min-h-[6rem] items-center gap-3 rounded-[8px] border border-line bg-surface p-4 sm:p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[7px] bg-accent-soft text-accent-text">
              <Icon className="size-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-2xl font-semibold leading-none text-ink">{value}</p>
              <p className="mt-1.5 truncate text-sm font-medium text-ink-soft">{label}</p>
              <p className="mt-0.5 text-xs text-muted">{detail}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="mt-5 flex flex-col gap-4 rounded-[8px] border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[7px] bg-surface-2 text-muted">
            <Award className="size-[18px]" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">Sertifikat LearnCode</p>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Selesaikan lesson dan lulus quiz untuk mendapatkan sertifikat yang dapat diverifikasi.
            </p>
          </div>
        </div>
        <Button asChild variant="secondary" size="sm" className="shrink-0">
          <Link href="/dashboard/certificates">
            Lihat sertifikat
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>

      {!hasAnyProgress ? (
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Ruang belajar</p>
              <h2 className="display-title mt-1">Kursus kamu</h2>
            </div>
            <Link href="/courses" className="inline-flex items-center gap-1.5 text-sm text-accent-text hover:underline">
              Lihat katalog
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="flex min-h-[17rem] flex-col items-center justify-center rounded-[8px] border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-surface-2 text-muted">
              <GraduationCap className="size-6" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-ink">Belum ada kursus</h3>
            <p className="mt-1 max-w-md text-sm text-muted">
              Pilih kursus untuk mulai belajar. Progress lesson dan hasil quiz akan tersimpan otomatis.
            </p>
            <Button asChild className="mt-5">
              <Link href="/courses">
                Jelajahi kursus
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      ) : (
        <>
          {data.recommended ? (
            <section className="mt-8">
              <div className="rounded-[8px] border border-line bg-surface">
                <div className="border-b border-line px-5 py-3 sm:px-6">
                  <p className="eyebrow">Langkah berikutnya</p>
                </div>
                <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
                  <div>
                    <p className="flex items-center gap-2 text-xs text-muted">
                      {data.recommended.kind === "quiz" ? (
                        <FileQuestion className="size-3.5" aria-hidden="true" />
                      ) : (
                        <BookOpen className="size-3.5" aria-hidden="true" />
                      )}
                      {data.recommended.context}
                    </p>
                    <h2 className="display-title mt-2 max-w-[28ch]">
                      {data.recommended.title}
                    </h2>
                    <p className="mt-2 text-sm text-muted">
                      {data.recommended.reason === "quiz"
                        ? "Semua langkah belajar sudah tersedia. Selesaikan quiz untuk memenuhi syarat sertifikat."
                        : data.recommended.reason === "start"
                          ? "Belum ada progress di kursus ini. Mulai dari lesson pertama."
                          : "Lanjutkan dari titik terakhir yang tersimpan."}
                    </p>
                    <Button asChild className="mt-4">
                      <Link href={data.recommended.href}>
                        {data.recommended.kind === "quiz" ? "Buka quiz" : "Lanjutkan belajar"}
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                  {recommendedCourse ? (
                    <div className="rounded-[6px] border border-line bg-canvas p-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-sm font-medium text-ink">{recommendedCourse.course.title}</p>
                        <span className="mono-meta">{recommendedCourse.percent}%</span>
                      </div>
                      <Progress value={recommendedCourse.percent} className="mt-2" />
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <dt className="text-muted">Lesson selesai</dt>
                          <dd className="mt-0.5 text-ink">
                            {recommendedCourse.completedCount}/{recommendedCourse.totalLessons}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Nilai quiz</dt>
                          <dd className="mt-0.5 text-ink">{formatScore(recommendedCourse.bestScore)}</dd>
                        </div>
                      </dl>
                    </div>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <section>
                <div className="flex items-end justify-between gap-4">
                  <h2 className="display-title">Kursus yang kamu pelajari</h2>
                  <span className="mono-meta">{activeCourses.length} aktif</span>
                </div>

                {activeCourses.length === 0 ? (
                  <div className="mt-4 rounded-[8px] border border-dashed border-line-strong p-6">
                    <p className="text-sm text-ink-soft">
                      Semua kursus yang dimulai sudah selesai. Lihat sertifikatmu
                      atau mulai kursus berikutnya.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 overflow-hidden rounded-[8px] border border-line bg-surface">
                    {activeCourses.map((state, index) => {
                      const nextLesson =
                        state.course.lessons.find(
                          (lesson) => !state.completedLessonIds.includes(lesson.slug),
                        ) ?? state.course.lessons[0];
                      const allDone = state.completedCount >= state.totalLessons;
                      return (
                        <div
                          key={state.course.slug}
                          className={`p-5 sm:p-6 ${index > 0 ? "border-t border-line" : ""}`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-[0.9375rem] font-medium text-ink">
                                  {state.course.title}
                                </h3>
                                <Badge variant="outline">{state.course.level}</Badge>
                                {state.bestScore !== null ? (
                                  <Badge variant={state.bestScore >= state.course.passingScore ? "success" : "warning"}>
                                    Quiz {state.bestScore}%
                                  </Badge>
                                ) : (
                                  <Badge variant="neutral">Quiz belum</Badge>
                                )}
                              </div>
                              <p className="mt-1.5 text-xs text-muted">
                                {state.completedCount}/{state.totalLessons} lesson selesai
                                {state.lastActivityAt
                                  ? ` · terakhir ${formatShortDate(state.lastActivityAt)}`
                                  : ""}
                              </p>
                            </div>
                            <span className="mono-meta">{state.percent}%</span>
                          </div>
                          <Progress value={state.percent} className="mt-3" />
                          <div className="mt-4 flex flex-wrap gap-2">
                            {!allDone && nextLesson ? (
                              <Button asChild size="sm">
                                <Link href={`/learn/${nextLesson.slug}`}>
                                  Lanjutkan: {nextLesson.title}
                                  <ArrowRight aria-hidden="true" />
                                </Link>
                              </Button>
                            ) : (
                              <Button asChild size="sm">
                                <Link href={`/courses/${state.course.slug}/quiz`}>
                                  <FileQuestion aria-hidden="true" />
                                  {state.bestScore !== null ? "Tinjau quiz" : "Kerjakan quiz"}
                                </Link>
                              </Button>
                            )}
                            <Button asChild size="sm" variant="secondary">
                              <Link href={`/courses/${state.course.slug}`}>Lihat kursus</Link>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {data.quizAwaiting.length > 0 ? (
                <section className="mt-8">
                  <h2 className="display-title">Menunggu quiz</h2>
                  <ul className="mt-3 border-t border-line">
                    {data.quizAwaiting.map((state) => (
                      <li
                        key={state.course.slug}
                        className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5"
                      >
                        <div>
                          <p className="text-sm text-ink">{state.course.title}</p>
                          <p className="mt-0.5 text-xs text-muted">
                            {state.completedCount}/{state.totalLessons} lesson selesai · nilai
                            minimal {state.course.passingScore}%
                          </p>
                        </div>
                        <Button asChild size="sm" variant="secondary">
                          <Link href={`/courses/${state.course.slug}/quiz`}>Kerjakan quiz</Link>
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {data.completed.length > 0 ? (
                <section className="mt-8">
                  <div className="flex items-end justify-between gap-4">
                    <h2 className="display-title">Kursus selesai</h2>
                    <Link
                      href="/dashboard/certificates"
                      className="text-xs text-accent-text underline-offset-2 hover:underline"
                    >
                      Semua sertifikat
                    </Link>
                  </div>
                  <ul className="mt-3 border-t border-line">
                    {data.completed.map((state) => (
                      <li
                        key={state.course.slug}
                        className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5"
                      >
                        <div>
                          <p className="flex items-center gap-2 text-sm text-ink">
                            <GraduationCap className="size-4 text-ok" aria-hidden="true" />
                            {state.course.title}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            Nilai akhir {formatScore(state.certificate?.finalScore)} ·{" "}
                            {state.certificate ? formatDate(state.certificate.issuedAt) : ""}
                          </p>
                        </div>
                        {state.certificate ? (
                          <Button asChild size="sm" variant="secondary">
                            <Link href={`/certificates/${state.certificate.certificateNumber}`}>
                              Lihat sertifikat
                            </Link>
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>

            <aside className="space-y-8 lg:col-span-4">
              <section>
                <h2 className="display-title">Aktivitas terbaru</h2>
                <ul className="mt-2 divide-y divide-line border-y border-line">
                  {data.recentActivity.length === 0 ? (
                    <li className="py-4 text-sm text-muted">
                      Aktivitas akan muncul setelah kamu menandai lesson selesai
                      atau mengirim quiz.
                    </li>
                  ) : (
                    data.recentActivity.map((activity, index) => (
                      <ActivityRow
                        key={`${activity.type}-${activity.at}-${index}`}
                        activity={activity}
                      />
                    ))
                  )}
                </ul>
              </section>

              <section className="rounded-[8px] border border-line bg-surface p-5">
                <p className="eyebrow">Alat belajar</p>
                <ul className="mt-3 space-y-3">
                  <li>
                    <Link
                      href="/ai-tutor"
                      className="group flex items-start gap-3 rounded-[4px] p-1 -m-1 hover:bg-surface-2"
                    >
                      <Sparkles className="mt-0.5 size-4 text-accent-text" aria-hidden="true" />
                      <span>
                        <span className="block text-sm font-medium text-ink">AI Tutor</span>
                        <span className="mt-0.5 block text-xs text-muted">
                          Tanya, debug, atau minta hint untuk lesson aktif.
                        </span>
                      </span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/playground"
                      className="group flex items-start gap-3 rounded-[4px] p-1 -m-1 hover:bg-surface-2"
                    >
                      <Code2 className="mt-0.5 size-4 text-accent-text" aria-hidden="true" />
                      <span>
                        <span className="block text-sm font-medium text-ink">Playground</span>
                        <span className="mt-0.5 block text-xs text-muted">
                          Eksperimen HTML, CSS, dan JavaScript di browser.
                        </span>
                      </span>
                    </Link>
                  </li>
                </ul>
              </section>

              <section>
                <div className="flex items-center justify-between">
                  <h2 className="display-title">Sertifikat</h2>
                  <Award className="size-4 text-muted" aria-hidden="true" />
                </div>
                {data.certificates.length === 0 ? (
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Belum ada sertifikat. Selesaikan seluruh lesson dan quiz
                    dengan nilai minimal kursus untuk menerbitkannya secara
                    otomatis.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-line border-y border-line">
                    {data.certificates.map((certificate) => (
                      <li key={certificate.certificateNumber} className="py-3">
                        <Link
                          href={`/certificates/${certificate.certificateNumber}`}
                          className="group flex items-center justify-between gap-3"
                        >
                          <span>
                            <span className="block text-sm text-ink group-hover:text-accent-text">
                              {certificate.courseTitle}
                            </span>
                            <span className="mt-0.5 block font-mono text-[10px] text-muted">
                              {certificate.certificateNumber}
                            </span>
                          </span>
                          <ArrowUpRight className="size-3.5 text-muted" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
