import { withApi } from "@/lib/api/handler";
import { checkOrderCodRisk } from "@/services/orders/cod-risk";

export const POST = withApi(
  {
    permission: "orders:write",
    rateLimit: { name: "orders.cod_risk", limit: 30, windowSec: 60 },
  },
  async ({ params, organizationId, uid }) => {
    const risk = await checkOrderCodRisk({ organizationId, uid }, params.id ?? "");
    return { risk };
  },
);
