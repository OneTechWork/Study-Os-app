import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getInstituteAnalyticsData } from "@/lib/queries/institute-analytics";
import { InstituteAnalyticsView } from "@/components/institute/institute-analytics-view";
import InstituteAnalyticsLoading from "./loading";

async function InstituteAnalyticsContent() {
  await connection();

  const data = await getInstituteAnalyticsData();
  if (!data) redirect("/login");

  return <InstituteAnalyticsView data={data} />;
}

export default function InstituteAnalyticsPage() {
  return (
    <React.Suspense fallback={<InstituteAnalyticsLoading />}>
      <InstituteAnalyticsContent />
    </React.Suspense>
  );
}
