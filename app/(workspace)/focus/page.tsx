import * as React from "react";
import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getFocusPageData } from "@/lib/queries/study-sessions";
import { getStudentProfile } from "@/lib/queries/profile";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { FocusManager } from "@/components/focus/focus-manager";
import FocusLoading from "./loading";

async function FocusContent() {
  await connection();

  const [subjects, focusData, profile, timeZone] = await Promise.all([
    getUserSubjects(),
    getFocusPageData(40),
    getStudentProfile(),
    getServerRequestTimeZone(),
  ]);

  return (
    <FocusManager
      subjects={subjects}
      sessions={focusData.sessions}
      stats={focusData.stats}
      timeZone={timeZone}
      focusDefaults={
        profile
          ? {
              defaultFocusMinutes: profile.defaultFocusMinutes,
              defaultBreakMinutes: profile.defaultBreakMinutes,
              strictLockdownDefault: profile.strictLockdownDefault,
              alarmSoundEnabled: profile.alarmSoundEnabled,
            }
          : undefined
      }
    />
  );
}

export default function FocusPage() {
  return (
    <React.Suspense fallback={<FocusLoading />}>
      <FocusContent />
    </React.Suspense>
  );
}
