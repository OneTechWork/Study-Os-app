import * as React from "react";
import { connection } from "next/server";
import { getWorkspaceAnalyticsData } from "@/lib/queries/analytics";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

async function DashboardContent() {
  await connection();

  const data = await getWorkspaceAnalyticsData();

  return <DashboardOverview data={data} />;
}

export default function DashboardPage() {
  return (
    <React.Suspense
      fallback={<WorkspacePageSkeleton kpiCount={4} bodyVariant="split" />}
    >
      <DashboardContent />
    </React.Suspense>
  );
}
