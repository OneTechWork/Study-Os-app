import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getInstituteSettingsData } from "@/lib/queries/institute-settings";
import { InstituteSettingsManager } from "@/components/institute/institute-settings-manager";
import InstituteSettingsLoading from "./loading";

async function InstituteSettingsContent() {
  await connection();

  const data = await getInstituteSettingsData();
  if (!data) redirect("/login");

  return <InstituteSettingsManager data={data} />;
}

export default function InstituteSettingsPage() {
  return (
    <React.Suspense fallback={<InstituteSettingsLoading />}>
      <InstituteSettingsContent />
    </React.Suspense>
  );
}
