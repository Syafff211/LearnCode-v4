import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth";
import { WebkuWorkspace } from "@/app/(app)/webku/webku-workspace";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "WebKu",
  description: "Buat, simpan, dan publikasikan website HTML, CSS, dan JavaScript milikmu.",
};

export default async function WebkuPage({ searchParams }: { searchParams: Promise<{ vercel?: string }> }) {
  await requireProfile("/webku");
  const { vercel } = await searchParams;
  return <WebkuWorkspace initialStatus={vercel} />;
}
