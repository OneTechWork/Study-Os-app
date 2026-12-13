import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getInstituteOverviewData } from "@/lib/queries/institute";
import { InstituteBatchesManager } from "@/components/institute/institute-batches-manager";
import InstituteBatchesLoading from "./loading";

async function InstituteBatchesContent() {
  await connection();

  const data = await getInstituteOverviewData();
  if (!data) redirect("/login");

  return (
    <InstituteBatchesManager batches={data.batches} students={data.students} />
  );
}

export default function InstituteBatchesPage() {
  return (
    <React.Suspense fallback={<InstituteBatchesLoading />}>
      <InstituteBatchesContent />
    </React.Suspense>
  );
}
