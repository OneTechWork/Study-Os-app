import * as React from "react";
import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserTimetable } from "@/lib/queries/timetable";
import { getStudentProfile } from "@/lib/queries/profile";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { getZonedDateParts } from "@/lib/date-utils";
import { TimetableManager } from "@/components/timetable/timetable-manager";
import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

async function TimetableContent() {
  await connection();

  const [subjects, periods, profile, timeZone] = await Promise.all([
    getUserSubjects(),
    getUserTimetable(),
    getStudentProfile(),
    getServerRequestTimeZone(),
  ]);

  const zonedNow = getZonedDateParts(new Date(), timeZone);

  return (
    <TimetableManager
      subjects={subjects}
      periods={periods}
      defaultPeriodMinutes={profile?.defaultPeriodMinutes ?? 60}
      timeZone={timeZone}
      initialTodayIndex={zonedNow.mondayIndex}
    />
  );
}

export default function TimetablePage() {
  return (
    <React.Suspense
      fallback={
        <WorkspacePageSkeleton kpiCount={3} bodyVariant="grid3" cardCount={6} />
      }
    >
      <TimetableContent />
    </React.Suspense>
  );
}
