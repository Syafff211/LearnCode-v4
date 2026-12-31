import type { Metadata } from "next";
import Link from "next/link";

import { PageBreadcrumbs } from "@/components/marketing/page-breadcrumbs";
import { canonicalUrl } from "@/lib/seo";

const title = "WebKu Documentation — LearnCode";
const description =
  "Panduan menggunakan WebKu untuk membuat, menyimpan, dan memublikasikan situs HTML, CSS, dan JavaScript lewat akun Vercel milikmu.";
const pageUrl = canonicalUrl("/webku/docs");

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: pageUrl },
  openGraph: { title, description, url: pageUrl, type: "website", siteName: "LearnCode", locale: "id_ID" },
};

export default function WebkuDocsPage() {
  return (
    <div className="container-lc py-8 sm:py-12 lg:py-14">
      <article className="mx-auto max-w-3xl">
        <PageBreadcrumbs label="Panduan WebKu" path="/webku/docs" />
        <header className="mt-8 border-b border-line pb-7 sm:pb-9">
          <p className="eyebrow">LearnCode · Panduan produk</p>
          <h1 className="display-section mt-2">Dokumentasi WebKu</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted">
            WebKu membantu siswa membuat situs statis dengan HTML, CSS, dan JavaScript, menyimpan draf, lalu menerbitkannya melalui akun Vercel mereka sendiri.
          </p>
        </header>

        <div className="divide-y divide-line text-sm leading-7 text-ink-soft">
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">1. Buat dan simpan situs</h2>
            <p className="mt-3">
              Masuk ke LearnCode, buka <strong className="text-ink">Tools → WebKu</strong>, lalu buat situs dengan nama subdomain yang tersedia. Setiap akun dapat memiliki maksimal tiga situs. Tulis HTML, CSS, dan JavaScript di editor, jalankan preview tersandbox, kemudian pilih Simpan untuk menyimpan draf pada akunmu.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">2. Hubungkan Vercel</h2>
            <p className="mt-3">
              Pilih Hubungkan Vercel dan setujui izin integrasi. Vercel membuat project dan deployment di akun atau team Vercel yang kamu pilih. LearnCode tidak menerbitkan kode siswa ke project LearnCode. Token akses disimpan terenkripsi di sisi server dan tidak dikirim ke browser.
            </p>
            <p className="mt-3">
              Penggunaan dan biaya yang dikenakan oleh Vercel mengikuti paket dan ketentuan akun Vercel yang terhubung. Pastikan kamu memahami pengaturan akunmu sebelum menerbitkan situs.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">3. Terbitkan dan kelola situs</h2>
            <p className="mt-3">
              Tekan Publish untuk membuat deployment statis pada project Vercel milikmu dan menghubungkan alamat <code className="font-mono text-xs">namasitus.learncode.web.id</code>. DNS dan validasi domain dikelola otomatis oleh LearnCode. Pembuatan sertifikat HTTPS dan pembaruan DNS dapat memerlukan waktu.
            </p>
            <p className="mt-3">
              WebKu mendukung HTML, CSS, dan JavaScript statis; bukan server backend, Node.js, atau database untuk situs terbitan. Unpublish melepas domain dan DNS serta menghentikan deployment publik. Hapus situs akan menghapus draf dan project WebKu terkait dari akun Vercel.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">4. Bantuan AI dan pelaporan</h2>
            <p className="mt-3">
              Bantuan AI Tutor menggunakan layanan AI LearnCode dan kuota harian yang sama dengan AI Tutor. Cuplikan kode dapat dikirim bersama pertanyaanmu agar AI memberi saran yang relevan. AI tidak menjalankan kode dan tidak menerapkan perubahan otomatis.
            </p>
            <p className="mt-3">
              Situs publik memiliki tautan pelaporan penyalahgunaan. Tim LearnCode dapat meninjau laporan dan menonaktifkan subdomain bila diperlukan.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">5. Gunakan dengan aman</h2>
            <p className="mt-3">
              Jangan masukkan kata sandi, token, data pribadi, atau rahasia lain ke kode situs publik. Kamu bertanggung jawab memastikan kode dan materi yang diterbitkan boleh digunakan, aman, serta mematuhi hukum dan ketentuan layanan pihak ketiga yang kamu gunakan.
            </p>
          </section>
        </div>
        <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-5 text-sm">
          <Link href="/webku/eula" className="text-accent-text underline underline-offset-4">Ketentuan lisensi WebKu</Link>
          <Link href="/privacy" className="text-accent-text underline underline-offset-4">Kebijakan Privasi LearnCode</Link>
        </div>
      </article>
    </div>
  );
}
