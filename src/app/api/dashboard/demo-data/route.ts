import { withApi } from "@/lib/api/handler";
import { loadDemoData } from "@/services/dashboard/demo-data";

export const dynamic = "force-dynamic";

export const POST = withApi(
  {
    permission: "org:manage",
    rateLimit: { name: "dashboard.demo", limit: 5, windowSec: 60 },
  },
  async ({ organizationId, uid }) => {
    const result = await loadDemoData({ organizationId, uid });
    return { demo: result };
  },
);
