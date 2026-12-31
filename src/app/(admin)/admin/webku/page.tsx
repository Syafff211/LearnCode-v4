import type { Metadata } from "next";
import { WebkuReports } from "@/components/admin/webku-reports";
import { requireAdminPage } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Laporan WebKu", robots: { index: false, follow: false } };

export default async function AdminWebkuPage() {
  await requireAdminPage("/admin/webku");
  return <WebkuReports />;
}
