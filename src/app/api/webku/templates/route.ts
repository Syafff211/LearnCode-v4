import { handleRouteError, jsonOk, requireApiSession } from "@/lib/api";
import { getSubscriptionEntitlement } from "@/lib/subscription/service";
import { WEBKU_TEMPLATE_CATALOG } from "@/lib/webku-template-catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user } = await requireApiSession();
    const entitlement = await getSubscriptionEntitlement(user.id);
    const unlocked = entitlement.planKey !== "free";
    return jsonOk({
      plan: entitlement.planKey,
      templates: WEBKU_TEMPLATE_CATALOG.map((template) => ({ ...template, locked: !unlocked })),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
