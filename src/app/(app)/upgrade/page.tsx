import type { Metadata } from "next";

import { UpgradeWorkspace } from "@/components/subscription/upgrade-workspace";
import { requireProfile } from "@/lib/auth";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { getAiSettings } from "@/lib/ai/settings";
import { isAIConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Paket LearnCode", description: "Pilih paket LearnCode Essential atau Advanced." };

export default async function UpgradePage() {
  const { user } = await requireProfile("/upgrade");
  const [entitlement, aiSettings] = await Promise.all([getSubscriptionEntitlement(user.id), getAiSettings()]);
  const reviewAvailable = aiSettings.enabled && aiSettings.features.includes("review") && isAIConfigured();
  return <UpgradeWorkspace currentPlan={entitlement.planKey} currentPlanName={entitlement.planName} expiresAt={entitlement.subscription?.expiresAt ?? null} reviewAvailable={reviewAvailable} />;
}
