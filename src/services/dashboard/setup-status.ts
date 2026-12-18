import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { isValidIdSegment } from "@/lib/ids";
import { invalid } from "@/lib/validation-error";
import { AGENT_SESSIONS, AGENTS } from "@/repositories/agents";
import { CONVERSATIONS } from "@/repositories/conversations";
import { PRODUCTS } from "@/repositories/products";
import { messengerClientFor } from "@/services/messenger/connections";
import { whatsappClientFor } from "@/services/whatsapp/connections";

import type { SetupStatus } from "./setup-status-model";

export type { SetupStatus };
export { isEmptyWorkspace } from "./setup-status-model";

async function hasAnyDoc(collection: string, orgId: string, extra?: [string, unknown]): Promise<boolean> {
  let q = adminDb().collection(collection).where("organizationId", "==", orgId);
  if (extra) q = q.where(extra[0], "==", extra[1]);
  const snap = await q.limit(1).get();
  return !snap.empty;
}

/**
 * Checks the four onboarding milestones for an organization in parallel.
 * Failures degrade gracefully to `false` so the Overview page never breaks on a partial read.
 */
export async function getSetupStatus(orgId: string): Promise<SetupStatus> {
  if (!isValidIdSegment(orgId)) throw invalid("organizationId", "Invalid organization");

  const [wa, msgr, hasProducts, hasAgent, hasConv, hasSession] = await Promise.allSettled([
    whatsappClientFor(orgId),
    messengerClientFor(orgId),
    hasAnyDoc(PRODUCTS, orgId, ["archived", false]),
    hasAnyDoc(AGENTS, orgId),
    hasAnyDoc(CONVERSATIONS, orgId),
    hasAnyDoc(AGENT_SESSIONS, orgId),
  ]);

  const channelConnected =
    (wa.status === "fulfilled" && wa.value !== null) ||
    (msgr.status === "fulfilled" && msgr.value !== null);

  return {
    channelConnected,
    hasProducts: hasProducts.status === "fulfilled" && hasProducts.value,
    hasAgent: hasAgent.status === "fulfilled" && hasAgent.value,
    hasTestMessage:
      (hasConv.status === "fulfilled" && hasConv.value) ||
      (hasSession.status === "fulfilled" && hasSession.value),
  };
}
