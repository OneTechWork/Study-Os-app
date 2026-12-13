import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getInstituteNoticesData } from "@/lib/actions/institute-notices";
import { InstituteNoticesManager } from "@/components/institute/institute-notices-manager";
import InstituteNoticesLoading from "./loading";

async function InstituteNoticesContent() {
  await connection();

  const data = await getInstituteNoticesData();
  if (!data) redirect("/login");

  return <InstituteNoticesManager data={data} />;
}

export default function InstituteNoticesPage() {
  return (
    <React.Suspense fallback={<InstituteNoticesLoading />}>
      <InstituteNoticesContent />
    </React.Suspense>
  );
}
