import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getStudentProfile } from "@/lib/queries/profile";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { SettingsManager } from "@/components/settings/settings-manager";
import SettingsLoading from "./loading";

async function SettingsContent() {
  await connection();

  const [profile, timeZone] = await Promise.all([
    getStudentProfile(),
    getServerRequestTimeZone(),
  ]);
  if (!profile) {
    redirect("/login");
  }

  return <SettingsManager profile={profile} timeZone={timeZone} />;
}

export default function SettingsPage() {
  return (
    <React.Suspense fallback={<SettingsLoading />}>
      <SettingsContent />
    </React.Suspense>
  );
}
