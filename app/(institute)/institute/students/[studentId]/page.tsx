import * as React from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getInstituteStudentReport } from "@/lib/queries/institute-student-report";
import { StudentReportView } from "@/components/institute/student-report-view";
import InstituteStudentReportLoading from "./loading";

async function InstituteStudentReportContent({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { studentId } = await params;
  const report = await getInstituteStudentReport(studentId);

  if (!report) {
    notFound();
  }

  return <StudentReportView report={report} />;
}

export default function InstituteStudentReportPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  return (
    <React.Suspense fallback={<InstituteStudentReportLoading />}>
      <InstituteStudentReportContent params={params} />
    </React.Suspense>
  );
}
