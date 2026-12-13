import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getDateKeyInTimeZone } from "@/lib/date-utils";
import { getInstituteOverviewData } from "@/lib/queries/institute";
import { InstituteStudentsManager } from "@/components/institute/institute-students-manager";
import InstituteStudentsLoading from "./loading";

async function InstituteStudentsContent() {
  await connection();

  const data = await getInstituteOverviewData();
  if (!data) redirect("/login");

  const todayIstKey = getDateKeyInTimeZone(
    new Date(),
    data.effectiveTimeZone,
  );

  return (
    <InstituteStudentsManager
      students={data.students}
      batches={data.batches}
      institute={{
        id: data.institute.id,
        name: data.institute.name,
        joinCode: data.institute.joinCode,
      }}
      todayIstKey={todayIstKey}
      timeZone={data.effectiveTimeZone}
    />
  );
}

export default function InstituteStudentsPage() {
  return (
    <React.Suspense fallback={<InstituteStudentsLoading />}>
      <InstituteStudentsContent />
    </React.Suspense>
  );
}
