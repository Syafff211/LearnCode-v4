import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth";
import { WebkuWorkspace } from "@/app/(app)/webku/webku-workspace";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "WebKu",
  description: "Buat project multi-file dan aplikasi full-stack dengan framework yang didukung Vercel.",
};

export default async function WebkuPage({ searchParams }: { searchParams: Promise<{ vercel?: string }> }) {
  await requireProfile("/webku");
  const { vercel } = await searchParams;
  return <WebkuWorkspace initialStatus={vercel} />;
}
