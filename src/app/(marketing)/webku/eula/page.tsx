import type { Metadata } from "next";
import Link from "next/link";

import { PageBreadcrumbs } from "@/components/marketing/page-breadcrumbs";
import { canonicalUrl } from "@/lib/seo";

const title = "WebKu End User License Agreement (EULA) — LearnCode";
const description =
  "Ketentuan penggunaan WebKu untuk editor project multi-file dan publikasi melalui akun Vercel pengguna.";
const pageUrl = canonicalUrl("/webku/eula");

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: pageUrl },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: pageUrl, type: "website", siteName: "LearnCode", locale: "id_ID" },
};

export default function WebkuEulaPage() {
  return (
    <div className="container-lc py-8 sm:py-12 lg:py-14">
      <article className="mx-auto max-w-3xl">
        <PageBreadcrumbs label="Ketentuan Lisensi WebKu" path="/webku/eula" />
        <header className="mt-8 border-b border-line pb-7 sm:pb-9">
          <p className="eyebrow">LearnCode · WebKu</p>
          <h1 className="display-section mt-2">End User License Agreement</h1>
          <p className="mt-2 text-sm text-muted">Perjanjian Lisensi Pengguna Akhir WebKu</p>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted">
            Ketentuan penggunaan editor, penyimpanan draf, dan publikasi situs WebKu.
          </p>
          <div className="mt-5 rounded-[6px] border border-highlight/40 bg-highlight/10 px-4 py-3 text-sm leading-6 text-ink-soft" role="note">
            <strong className="font-semibold text-ink">Draf untuk ditinjau.</strong> Sebelum digunakan sebagai perjanjian final, pengelola LearnCode perlu memverifikasi identitas hukum dan kontak pengelola, hukum yang berlaku, serta kesesuaian ketentuan ini dengan kebijakan LearnCode.
          </div>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
            Draf terakhir diperbarui: <time dateTime="2026-11-15">15 November 2026</time>
          </p>
        </header>

        <div className="divide-y divide-line text-sm leading-7 text-ink-soft">
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">1. Persetujuan dan lisensi</h2>
            <p className="mt-3">
              Dengan menggunakan WebKu, kamu menyetujui ketentuan ini. Selama kamu mematuhinya, LearnCode memberimu izin terbatas, non-eksklusif, tidak dapat dipindahtangankan, dan dapat dicabut untuk menggunakan editor WebKu, preview, penyimpanan draf, serta alur publikasi yang disediakan LearnCode.
            </p>
            <p className="mt-3">
              Izin ini hanya untuk menggunakan fitur WebKu. Izin ini tidak memindahkan kepemilikan LearnCode, merek, atau perangkat lunaknya kepadamu.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">2. Kode dan konten milikmu</h2>
            <p className="mt-3">
              Kamu tetap memiliki hak atas kode dan konten yang kamu buat, sepanjang kamu memang memiliki hak tersebut. Untuk menjalankan fitur WebKu, kamu memberi LearnCode izin terbatas untuk menyimpan draf, menampilkan preview, mengirim cuplikan kode ke AI Tutor jika kamu memintanya, serta mengirim dan mengelola deployment pada akun Vercel yang kamu hubungkan.
            </p>
            <p className="mt-3">
              Kode yang diterbitkan dapat diakses publik melalui subdomain WebKu dan deployment Vercel terkait. Jangan menerbitkan kata sandi, token, data pribadi, atau materi yang tidak berhak kamu bagikan.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">3. Akun Vercel, domain, dan biaya pihak ketiga</h2>
            <p className="mt-3">
              Saat kamu menghubungkan Vercel, kamu mengizinkan LearnCode menggunakan izin integrasi yang kamu setujui untuk membuat dan mengelola project, deployment, serta domain WebKu pada akun atau team Vercel pilihanmu. Project dan deployment tersebut berada di akun Vercel yang terhubung, bukan di akun Vercel LearnCode.
            </p>
            <p className="mt-3">
              Kamu bertanggung jawab atas akun Vercel, pengaturan, batas pemakaian, biaya, dan ketentuan Vercel yang berlaku padamu. LearnCode mengelola record DNS untuk subdomain WebKu agar situs dapat diarahkan ke deployment tersebut. Pengaturan DNS LearnCode tidak memberimu kepemilikan atas domain induk.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">4. Batas penggunaan dan tanggung jawab</h2>
            <p className="mt-3">
              WebKu memungkinkan project multi-file dan framework yang didukung build/runtime Vercel, dengan batas maksimal tiga project per akun. Kamu bertanggung jawab atas kode, dependensi, konten, keamanan, serta biaya yang dikenakan oleh layanan Vercel atau database yang kamu hubungkan, dan wajib memiliki hak serta izin yang diperlukan.
            </p>
            <p className="mt-3">
              Jangan menggunakan WebKu untuk phishing, malware, penipuan, spam, pelanggaran privasi atau hak pihak lain, atau aktivitas yang melanggar hukum maupun ketentuan layanan pihak ketiga. Jangan mencoba mengakses akun, token, DNS, atau project yang bukan milikmu.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">5. Pelaporan dan penonaktifan</h2>
            <p className="mt-3">
              Pengunjung dapat melaporkan situs yang diduga menyalahgunakan layanan. Untuk melindungi pengguna, LearnCode dapat meninjau laporan, menangguhkan fitur WebKu, menonaktifkan subdomain dengan menghapus record DNS, atau melepaskan domain dan deployment dari project Vercel jika diperlukan.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">6. Unpublish, penghapusan, dan ketersediaan</h2>
            <p className="mt-3">
              Kamu dapat melakukan unpublish untuk menghentikan deployment publik dan melepaskan domain WebKu; draf tetap tersimpan. Menghapus situs akan menghapus draf serta project WebKu terkait sesuai alur produk. Perubahan DNS dan ketersediaan HTTPS dapat memerlukan waktu untuk diterapkan.
            </p>
            <p className="mt-3">
              LearnCode berupaya menjaga fitur tetap tersedia, tetapi tidak menjamin layanan tanpa gangguan atau bahwa setiap situs akan selalu dapat diakses. Ketersediaan deployment dan DNS juga bergantung pada Vercel, Cloudflare, jaringan, serta konfigurasi akun yang kamu gunakan.
            </p>
          </section>
          <section className="py-7 sm:py-8">
            <h2 className="display-title text-ink">7. Perubahan dan kontak</h2>
            <p className="mt-3">
              Ketentuan dapat diperbarui ketika fitur atau kewajiban layanan berubah. Versi final perlu mencantumkan tanggal berlaku dan cara menghubungi pengelola. Untuk informasi pemrosesan data, baca <Link href="/privacy" className="text-accent-text underline underline-offset-4">Kebijakan Privasi LearnCode</Link>.
            </p>
          </section>
        </div>
        <p className="mt-6 border-t border-line pt-5 text-xs leading-6 text-muted">
          Catatan: ini adalah draf produk, bukan nasihat hukum. Lengkapi identitas pengelola, kontak, yurisdiksi, dan proses persetujuan sebelum menetapkannya sebagai EULA final.
        </p>
      </article>
    </div>
  );
}
