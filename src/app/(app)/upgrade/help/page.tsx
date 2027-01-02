import type { Metadata } from "next";
import { getPlatformSettings } from "@/lib/platform";
import { SubscriptionPolicyPage } from "@/components/subscription/policy-page";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bantuan pembayaran LearnCode" };
export default async function HelpPage() {
  const platform = await getPlatformSettings();
  const contact = platform.contactEmail ? `Hubungi ${platform.contactEmail} melalui email, dengan menyertakan email akun, Order ID, invoice ID jika tersedia, waktu transaksi, dan nominal.` : platform.contactUrl ? `Gunakan kanal bantuan resmi: ${platform.contactUrl}. Sertakan email akun, Order ID, invoice ID jika tersedia, waktu transaksi, dan nominal.` : "Hubungi kanal resmi LearnCode yang diberikan oleh administrator atau tim layanan. Sertakan email akun, Order ID, invoice ID jika tersedia, waktu transaksi, dan nominal.";
  return <SubscriptionPolicyPage title="Bantuan pembayaran" intro="Langkah aman bila invoice atau langganan belum sesuai." sections={[
    { heading: "Status belum berubah", body: "Pembayaran diaktifkan setelah webhook MahiPay diverifikasi oleh server. Pastikan invoice dibayar sebelum waktu kedaluwarsa dan tunggu beberapa saat sambil memuat ulang halaman. Cek juga riwayat pembayaran di Pengaturan." },
    { heading: "Invoice pending atau kedaluwarsa", body: "Halaman pembayaran menampilkan QRIS dan batas waktunya. Invoice kedaluwarsa atau dibatalkan tidak dapat dipakai lagi; kembali ke halaman paket untuk membuat pesanan baru. Jangan bagikan QR atau tautan invoice kepada orang lain." },
    { heading: "Hubungi bantuan", body: contact },
    { heading: "Jaga keamanan akun", body: "LearnCode tidak akan meminta password, PIN, OTP, atau private API key MahiPay melalui chat. Jangan mengirim data kartu lengkap atau rahasia server." },
  ]} />;
}
