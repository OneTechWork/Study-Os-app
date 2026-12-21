import * as React from "react";
import Image from "next/image";
import { redirect } from "next/navigation";
import { after, connection } from "next/server";
import type { SubjectColor } from "@/types";
import { createClient, getCachedServerUser } from "@/lib/supabase/server";
import { resolveAndSyncUserRole } from "@/lib/auth/resolve-role";
import {
  createAdminClient,
  hasAdminClientConfig,
} from "@/lib/supabase/admin";
import { syncSmartRemindersForUser } from "@/lib/push/sync-reminders";
import { getInstituteShellData } from "@/lib/queries/institute";
import { InstituteShell } from "@/components/institute/institute-shell";
import type {
  GlobalSearchItem,
  WorkspaceNotificationItem,
  WorkspaceUser,
} from "@/components/layout/user-context";

function InstituteFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading StudyOS Institute Command Center"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#050812] px-4 text-white"
      style={{
        background:
          "radial-gradient(circle at 50% 45%, #161236 0%, #080b19 55%, #050711 100%)",
      }}
    >
      <div className="relative z-10 w-full max-w-[340px] rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-cyan-400/30 p-[1.5px] shadow-[0_28px_70px_-15px_rgba(0,0,0,0.85),0_0_50px_-12px_rgba(139,92,246,0.42)]">
        <div className="relative flex flex-col items-center overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/90 px-7 py-8 text-center backdrop-blur-2xl">
          <div className="relative flex h-16 w-16 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/15" />
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-violet-400/20 border-t-violet-400 border-r-cyan-400" />
            <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border border-violet-300/35 bg-gradient-to-br from-violet-600/35 to-indigo-600/35">
              <Image
                src="/icons/icon-96.png"
                alt="StudyOS"
                width={44}
                height={44}
                priority
                unoptimized
                className="h-full w-full scale-[1.22] object-cover"
              />
            </div>
          </div>

          <h2 className="mt-4 bg-gradient-to-r from-white via-violet-100 to-cyan-200 bg-clip-text text-xl font-bold tracking-tight text-transparent">
            StudyOS Institute
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Syncing batches, students &amp; live telemetry...
          </p>
        </div>
      </div>
    </div>
  );
}

const INSTITUTE_SYNC_COOLDOWN_MS = 3 * 60 * 1000;
const recentInstituteSyncMap = new Map<string, number>();

function shouldRunInstituteReminderSync(key: string): boolean {
  const now = Date.now();
  const lastRun = recentInstituteSyncMap.get(key) ?? 0;
  if (now - lastRun < INSTITUTE_SYNC_COOLDOWN_MS) {
    return false;
  }
  recentInstituteSyncMap.set(key, now);
  if (recentInstituteSyncMap.size > 300) {
    for (const [entryKey, ts] of recentInstituteSyncMap) {
      if (now - ts >= INSTITUTE_SYNC_COOLDOWN_MS) {
        recentInstituteSyncMap.delete(entryKey);
      }
    }
  }
  return true;
}

async function AuthenticatedInstitute({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  const [supabase, user] = await Promise.all([
    createClient(),
    getCachedServerUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const isVerifiedInstituteMeta =
    user.app_metadata?.role === "institute" &&
    user.user_metadata?.role === "institute";

  if (!isVerifiedInstituteMeta) {
    const { isInstituteOwner } = await resolveAndSyncUserRole(user, supabase);
    if (!isInstituteOwner) {
      redirect("/dashboard");
    }
  }

  const [shellData, notificationsRes, pushSubsRes] = await Promise.all([
    getInstituteShellData(),
    supabase
      .from("user_notifications")
      .select("id, title, body, category, url, is_read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(15),
    supabase
      .from("push_subscriptions")
      .select("endpoint")
      .eq("user_id", user.id),
  ]);

  if (!shellData) {
    redirect("/login");
  }

  const timeZone = shellData.effectiveTimeZone;
  if (shouldRunInstituteReminderSync(`${user.id}:${timeZone}`)) {
    if (hasAdminClientConfig()) {
      const userId = user.id;
      after(async () => {
        try {
          const admin = createAdminClient();
          await syncSmartRemindersForUser(userId, {
            client: admin,
            timeZone,
          });
        } catch {
          // Non-blocking background sync
        }
      });
    } else {
      await syncSmartRemindersForUser(user.id, {
        client: supabase,
        timeZone,
      }).catch(() => null);
    }
  }

  const workspaceUser: WorkspaceUser = {
    id: user.id,
    fullName: shellData.teacherName,
    email: shellData.teacherEmail,
    className: shellData.institute.name,
    avatarColor: shellData.teacherAvatarColor ?? ("violet" as SubjectColor),
  };

  const searchItems: GlobalSearchItem[] = [
    ...shellData.searchStudents.map((st) => ({
      id: st.studentId,
      title: st.fullName,
      subtitle: `${st.rollNo ? `#${st.rollNo} • ` : ""}${st.className || "Student"}`,
      type: "Student" as const,
      href: `/institute/students/${st.studentId}`,
    })),
    ...shellData.searchBatches.map((b) => ({
      id: b.id,
      title: b.name,
      subtitle: `${b.subjectName} • ${b.enrolledCount} student${b.enrolledCount === 1 ? "" : "s"}`,
      type: "Batch" as const,
      href: "/institute/batches",
    })),
    ...shellData.searchBroadcasts.map((br) => ({
      id: br.id,
      title: br.title,
      subtitle: `${br.subjectName || "General"} • ${br.type === "test" ? "Coaching Test" : br.type === "routine" ? "Daily Routine" : "Homework"}`,
      type: (br.type === "test" ? "Test" : "Task") as GlobalSearchItem["type"],
      href: br.type === "test" ? "/institute/exams" : "/institute/homework",
    })),
    {
      id: "nav-notices",
      title: "Notices & Push Hub",
      subtitle: "Send lock-screen notices & check teacher activity",
      type: "Task",
      href: "/institute/notices",
    },
    {
      id: "nav-analytics",
      title: "Cohort Analytics & Leaderboard",
      subtitle: "30d focus hours, batch comparison & rankings",
      type: "Subject",
      href: "/institute/analytics",
    },
    {
      id: "nav-settings",
      title: "Institute Settings & Join Code",
      subtitle: `Code ${shellData.institute.joinCode} • Profile & backups`,
      type: "Subject",
      href: "/institute/settings",
    },
  ];

  const notifications: WorkspaceNotificationItem[] = (
    notificationsRes.data ?? []
  ).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    category: n.category,
    url: n.url,
    isRead: Boolean(n.is_read),
    createdAt: n.created_at,
  }));

  const subscribedEndpoints = (pushSubsRes.data ?? [])
    .map((r) => r.endpoint)
    .filter((ep): ep is string => typeof ep === "string" && ep.length > 0);

  return (
    <InstituteShell
      user={workspaceUser}
      institute={{
        id: shellData.institute.id,
        name: shellData.institute.name,
        joinCode: shellData.institute.joinCode,
        city: shellData.institute.city,
        coachingType: shellData.institute.coachingType,
      }}
      searchItems={searchItems}
      notifications={notifications}
      subscribedEndpoints={subscribedEndpoints}
    >
      {children}
    </InstituteShell>
  );
}

export default function InstituteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <React.Suspense fallback={<InstituteFallback />}>
      <AuthenticatedInstitute>{children}</AuthenticatedInstitute>
    </React.Suspense>
  );
}
