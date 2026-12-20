import { z } from "zod";

import { withApi } from "@/lib/api/handler";
import { PAYMENT_LINK_PURPOSES } from "@/schemas/payment";
import { createPaymentLink } from "@/services/payments/links";

const optionalBodySchema = z
  .object({
    purpose: z.enum(PAYMENT_LINK_PURPOSES).optional(),
  })
  .optional();

export const POST = withApi(
  {
    permission: "orders:write",
    rateLimit: { name: "orders.payment_link", limit: 20, windowSec: 60 },
  },
  async ({ params, organizationId, req }) => {
    const origin = req.headers.get("origin") ?? "http://localhost:3000";
    let purpose: "full" | "delivery_advance" | undefined;
    try {
      const text = await req.text();
      if (text.trim().length > 0) {
        const parsed = optionalBodySchema.safeParse(JSON.parse(text));
        if (parsed.success) purpose = parsed.data?.purpose;
      }
    } catch {
      // Empty or non-JSON callers default to "full".
    }
    return createPaymentLink(organizationId, params.id ?? "", origin, { purpose });
  },
);
