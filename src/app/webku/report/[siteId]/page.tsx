import { notFound } from "next/navigation";
import { WebkuReportForm } from "@/app/webku/report/[siteId]/report-form";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Laporkan website WebKu", robots: { index: false, follow: false } };

export default async function WebkuReportPage({ params }: { params: Promise<{ siteId: string }> }) {
  const { siteId } = await params;
  const { data, error } = await createSupabaseAdminClient().from("webku_sites").select("id,subdomain").eq("id", siteId).eq("status", "published").maybeSingle();
  if (error || !data) notFound();
  return <WebkuReportForm siteId={data.id} subdomain={data.subdomain} />;
}
