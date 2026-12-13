import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getInstituteCommandCenterData } from "@/lib/queries/institute-dashboard";
import { InstituteCommandCenter } from "@/components/institute/institute-command-center";
import InstituteDashboardLoading from "./loading";

async function InstituteDashboardContent() {
  await connection();

  const data = await getInstituteCommandCenterData();
  if (!data) redirect("/login");

  return <InstituteCommandCenter data={data} />;
}

export default function InstituteDashboardPage() {
  return (
    <React.Suspense fallback={<InstituteDashboardLoading />}>
      <InstituteDashboardContent />
    </React.Suspense>
  );
}
