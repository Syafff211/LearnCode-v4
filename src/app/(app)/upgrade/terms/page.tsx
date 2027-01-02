import type { Metadata } from "next";
import { SubscriptionPolicyPage } from "@/components/subscription/policy-page";

export const metadata: Metadata = { title: "Syarat langganan LearnCode" };
export default function TermsPage() {
  return <SubscriptionPolicyPage title="Syarat langganan" intro="Ketentuan paket Essential dan Advanced LearnCode." sections={[
    { heading: "Paket dan pembayaran", body: "Harga, durasi, dan benefit yang ditampilkan di halaman paket berlaku untuk order yang dibuat saat itu. Pembayaran diproses melalui MahiPay. Paket baru diaktifkan setelah server LearnCode menerima dan memvalidasi notifikasi pembayaran yang sah; tampilan status dari penyedia saja tidak mengaktifkan paket." },
    { heading: "Masa aktif dan perpanjangan", body: "Langganan tidak diperpanjang otomatis. Pembelian paket berbayar yang sama saat masih aktif menambahkan durasi pada sisa masa aktif. Pembelian paket berbeda mengikuti keputusan server pada saat pemrosesan pembayaran. Tanggal masa aktif tercantum di Pengaturan." },
    { heading: "Batas benefit", body: "Batas slot WebKu, kuota AI harian, riwayat versi, badge, dan statistik mengikuti entitlement yang aktif pada server. Setelah paket berakhir atau turun, website online yang sudah terbit tidak dihapus otomatis, tetapi penambahan situs, publish yang melampaui batas, dan benefit berbayar lain mengikuti batas paket saat ini. Kuota AI reset berdasarkan hari kalender pada zona waktu layanan." },
    { heading: "Konten dan layanan gratis", body: "Materi belajar dan sertifikat tetap gratis. Benefit yang belum tersedia atau tidak didukung pada proyek tertentu tidak dijanjikan sebagai layanan yang berfungsi; kelayakan statistik WebKu bergantung pada format deployment yang didukung." },
  ]} />;
}
