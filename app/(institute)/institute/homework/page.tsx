import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getInstituteHomeworkData } from "@/lib/queries/institute-broadcasts";
import { InstituteHomeworkManager } from "@/components/institute/institute-homework-manager";
import InstituteHomeworkLoading from "./loading";

async function InstituteHomeworkContent() {
  await connection();

  const data = await getInstituteHomeworkData();
  if (!data) redirect("/login");

  return <InstituteHomeworkManager data={data} />;
}

export default function InstituteHomeworkPage() {
  return (
    <React.Suspense fallback={<InstituteHomeworkLoading />}>
      <InstituteHomeworkContent />
    </React.Suspense>
  );
}
