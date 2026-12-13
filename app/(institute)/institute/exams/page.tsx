import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getInstituteExamsData } from "@/lib/queries/institute-broadcasts";
import { InstituteExamsManager } from "@/components/institute/institute-exams-manager";
import InstituteExamsLoading from "./loading";

async function InstituteExamsContent() {
  await connection();

  const data = await getInstituteExamsData();
  if (!data) redirect("/login");

  return <InstituteExamsManager data={data} />;
}

export default function InstituteExamsPage() {
  return (
    <React.Suspense fallback={<InstituteExamsLoading />}>
      <InstituteExamsContent />
    </React.Suspense>
  );
}
