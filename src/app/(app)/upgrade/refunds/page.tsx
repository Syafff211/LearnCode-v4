import type { Metadata } from "next";
import { SubscriptionPolicyPage } from "@/components/subscription/policy-page";

export const metadata: Metadata = { title: "Kebijakan pengembalian dana LearnCode" };
export default function RefundsPage() {
  return <SubscriptionPolicyPage title="Kebijakan pengembalian dana" intro="Informasi penanganan pembayaran langganan yang bermasalah." sections={[
    { heading: "Sebelum mengajukan", body: "Periksa status invoice dan riwayat pembayaran di Pengaturan. Transaksi yang masih pending, kedaluwarsa, atau dibatalkan tidak mengaktifkan paket. Jika saldo terdebit tetapi status belum berubah, jangan membayar invoice yang sama berulang kali; simpan Order ID dan bukti transaksi." },
    { heading: "Permintaan pemeriksaan", body: "Hubungi bantuan LearnCode untuk pembayaran ganda, nominal yang tidak sesuai, transaksi sukses yang belum tercatat, atau dugaan transaksi tanpa izin. Tim akan mencocokkan Order ID, invoice, total pembayaran dan konfirmasi penyedia. Mengirim permintaan tidak otomatis berarti pengembalian dana disetujui." },
    { heading: "Keputusan dan proses", body: "Pengembalian dana hanya diproses setelah pemeriksaan transaksi serta sesuai ketentuan penyedia pembayaran dan peraturan yang berlaku. Bila disetujui, metode dan waktu pengembalian mengikuti proses MahiPay atau kanal pembayaran terkait. LearnCode tidak menyimpan data kartu atau kredensial pembayaran." },
    { heading: "Informasi yang disertakan", body: "Sertakan email akun, Order ID, waktu dan nominal transaksi, serta bukti pembayaran yang telah menyamarkan data sensitif. Jangan pernah mengirim kata sandi, PIN, OTP, atau nomor kartu lengkap." },
  ]} />;
}
