import type { Metadata } from "next";

import { PaymentWorkspace } from "@/components/subscription/payment-workspace";
import { requireProfile } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pembayaran paket LearnCode" };

export default async function PaymentPage({ params }: { params: Promise<{ orderId: string }> }) {
  await requireProfile("/upgrade");
  const { orderId } = await params;
  return <PaymentWorkspace orderId={orderId} />;
}
