/**
 * The mock checkout exists only where mock integrations are allowed (development, or a staging
 * deployment with ENABLE_MOCK_INTEGRATIONS=true). Everywhere else it is a 404.
 */
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { mockIntegrationsAllowed } from "@/config/env";

export const dynamic = "force-dynamic";

export default function MockCheckoutLayout({ children }: { children: ReactNode }) {
  if (!mockIntegrationsAllowed()) notFound();
  return children;
}
