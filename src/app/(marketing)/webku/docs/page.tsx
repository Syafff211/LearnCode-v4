import type { Metadata } from "next";
import Link from "next/link";

import { PageBreadcrumbs } from "@/components/marketing/page-breadcrumbs";
import { canonicalUrl } from "@/lib/seo";

const title = "WebKu Documentation — LearnCode";
const description =
  "Panduan membuat project multi-file dan aplikasi full-stack WebKu dengan framework yang didukung Vercel.";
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
            WebKu menyediakan workspace project multi-file untuk membuat situs maupun aplikasi full-stack, lalu menerbitkannya melalui akun Vercel milikmu.
          </p>
        </header>

        <div className="divide-y divide-line text-sm leading-7 text-ink-soft">
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">1. Buat dan simpan situs</h2>
            <p className="mt-3">
              Masuk ke LearnCode, buka <strong className="text-ink">Tools → WebKu</strong>, lalu buat project dengan nama subdomain yang tersedia. Setiap akun dapat memiliki maksimal tiga project. Pilih template HTML/CSS/JavaScript atau Next.js full-stack, tambah file dari Explorer, atau impor project ZIP. Simpan draf untuk menyimpan seluruh struktur file di akunmu. Preview tersandbox di editor menjalankan halaman HTML sederhana; framework penuh dibangun oleh Vercel saat publish.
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
              Tekan Publish untuk mengirim file project ke project Vercel milikmu. Vercel membangun framework yang dikenali dari manifest seperti <code className="font-mono text-xs">package.json</code> dan menjalankan backend/API pada runtime yang didukung Vercel. Domain <code className="font-mono text-xs">namasitus.learncode.web.id</code>, DNS, dan validasi domain dikelola otomatis oleh LearnCode. Build berlangsung di Vercel, bukan di server LearnCode.
            </p>
            <p className="mt-3">
              Pilih framework yang didukung build/runtime Vercel; ini bukan host container untuk runtime apa pun. LearnCode tidak menyediakan database khusus untuk setiap situs: hubungkan layanan database milikmu melalui environment variables di Pengaturan editor (tersedia setelah project Vercel dibuat). Nilai disimpan langsung di Vercel, tidak ditampilkan kembali, dan perlu publish ulang agar deployment baru memakainya. Jangan unggah file <code className="font-mono text-xs">.env</code>, token, atau rahasia ke ZIP. Maksimal 100 file, 1 MB per file, dan 2,5 MB total per project; folder <code className="font-mono text-xs">node_modules</code> tidak perlu diimpor. Unpublish melepas domain dan DNS; menghapus situs juga menghapus project WebKu terkait dari akun Vercel.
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
