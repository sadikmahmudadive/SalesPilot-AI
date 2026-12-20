import type { Metadata } from "next";
import { Suspense } from "react";

import {
  ActivityKpiGrid,
  ActivityKpiGridSkeleton,
  KpiGrid,
  KpiGridSkeleton,
} from "@/components/dashboard/kpi-grid";
import { PageHeader } from "@/components/dashboard/page-header";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { can } from "@/lib/security/permissions";
import { getActivityOverview, getOverview } from "@/services/dashboard/overview";
import { getSetupStatus, isEmptyWorkspace } from "@/services/dashboard/setup-status";

export const metadata: Metadata = { title: "Overview" };

async function DashboardOverviewContent({
  organizationId,
  organizationName,
  canLoadDemo,
}: {
  organizationId: string;
  organizationName: string;
  canLoadDemo: boolean;
}) {
  const [overview, activity] = await Promise.all([
    getOverview(organizationId),
    getActivityOverview(organizationId),
  ]);

  if (isEmptyWorkspace(overview, activity)) {
    const setupStatus = await getSetupStatus(organizationId);
    return (
      <SetupChecklist
        organizationName={organizationName}
        status={setupStatus}
        canLoadDemo={canLoadDemo}
      />
    );
  }

  return (
    <>
      <KpiGrid organizationId={organizationId} initialOverview={overview} />
      <ActivityKpiGrid organizationId={organizationId} initialActivity={activity} />
    </>
  );
}

// Reads the session (cookies) via requireDashboardContext, so this renders per request; the counts are
// never cached. The header streams immediately and the overview or setup checklist fills in behind a skeleton.
export default async function DashboardPage() {
  const ctx = await requireDashboardContext();
  if (!ctx) return null;

  const name = ctx.displayName ?? ctx.email ?? "there";
  return (
    <div>
      <PageHeader
        title={`Welcome, ${name}`}
        description={`Here is where ${ctx.organizationName} stands today.`}
      />
      <Suspense
        fallback={
          <>
            <KpiGridSkeleton />
            <ActivityKpiGridSkeleton />
          </>
        }
      >
        <DashboardOverviewContent
          organizationId={ctx.organizationId}
          organizationName={ctx.organizationName}
          canLoadDemo={can(ctx.role, "org:manage")}
        />
      </Suspense>
    </div>
  );
}
