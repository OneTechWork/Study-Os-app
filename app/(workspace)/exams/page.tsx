import * as React from "react";
import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserExams } from "@/lib/queries/exams";
import { getStudentProfile } from "@/lib/queries/profile";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { getDateKeyInTimeZone } from "@/lib/date-utils";
import { ExamsManager } from "@/components/exams/exams-manager";
import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

async function ExamsContent() {
  await connection();

  const [subjects, exams, profile, timeZone] = await Promise.all([
    getUserSubjects(),
    getUserExams(),
    getStudentProfile(),
    getServerRequestTimeZone(),
  ]);

  const initialTodayStr = getDateKeyInTimeZone(new Date(), timeZone);

  return (
    <ExamsManager
      subjects={subjects}
      exams={exams}
      examAlertDays={profile?.examAlertDays ?? 7}
      timeZone={timeZone}
      initialTodayStr={initialTodayStr}
    />
  );
}

export default function ExamsPage() {
  return (
    <React.Suspense
      fallback={
        <WorkspacePageSkeleton kpiCount={3} bodyVariant="grid2" cardCount={2} />
      }
    >
      <ExamsContent />
    </React.Suspense>
  );
}
