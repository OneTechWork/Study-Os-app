import * as React from "react";
import { connection } from "next/server";
import { getWorkspaceAnalyticsData } from "@/lib/queries/analytics";
import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";
import AnalyticsLoading from "./loading";

async function AnalyticsContent() {
  await connection();

  const data = await getWorkspaceAnalyticsData();

  return <AnalyticsDashboard data={data} />;
}

export default function AnalyticsPage() {
  return (
    <React.Suspense fallback={<AnalyticsLoading />}>
      <AnalyticsContent />
    </React.Suspense>
  );
}
