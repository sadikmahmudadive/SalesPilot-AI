import type { ActivityOverview, Overview } from "./overview";

export interface SetupStatus {
  channelConnected: boolean;
  hasProducts: boolean;
  hasAgent: boolean;
  hasTestMessage: boolean;
}

const zeroOrFailed = (m: { ok: boolean; value?: number }): boolean => !m.ok || m.value === 0;

/**
 * True when a workspace has no recorded activity yet (new account with zero customers,
 * products, orders today, conversations, and voice calls), so the Overview page should
 * present the onboarding checklist instead of eight cards of zeros.
 */
export function isEmptyWorkspace(overview: Overview, activity: ActivityOverview): boolean {
  return (
    zeroOrFailed(overview.customers) &&
    zeroOrFailed(overview.products) &&
    zeroOrFailed(overview.ordersToday) &&
    zeroOrFailed(activity.conversations) &&
    zeroOrFailed(activity.voiceCalls)
  );
}
