/**
 * POST /api/integrations/messenger/test -> 200 summary with `lastTestResult` ("ok" with the Page
 * name from Meta, or "failed"). 404 when no Page is connected.
 */
import { withApi } from "@/lib/api/handler";
import { testMessengerConnection } from "@/services/messenger/connections";

export const dynamic = "force-dynamic";

export const POST = withApi(
  {
    permission: "integrations:manage",
    rateLimit: { name: "integrations.messenger.test", limit: 10, windowSec: 60 },
  },
  async ({ organizationId, uid }) => testMessengerConnection({ organizationId, uid }),
);
