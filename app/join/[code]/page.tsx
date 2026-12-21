import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAndSyncUserRole } from "@/lib/auth/resolve-role";
import {
  JoinInstituteCard,
  type PublicBatchOption,
  type PublicInstituteInfo,
} from "@/components/institute/join-institute-card";

function JoinLoadingShell() {
  return (
    <div className="relative w-full max-w-md rounded-[28px] bg-gradient-to-b from-violet-400/50 via-purple-500/20 to-cyan-400/25 p-[1.5px]">
      <div className="glass-card flex flex-col items-center rounded-[26.5px] bg-[#0a0e1d]/90 px-7 py-10 text-center backdrop-blur-2xl">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-violet-400/25 border-t-violet-400 border-r-cyan-400" />
        <p className="mt-4 text-sm font-semibold text-white">
          Loading Institute Invite...
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Verifying coaching invite link &amp; available batches
        </p>
      </div>
    </div>
  );
}

async function JoinInstituteResolver({
  paramsPromise,
}: {
  paramsPromise: Promise<{ code: string }>;
}) {
  await connection();

  const { code } = await paramsPromise;
  const normalizedCode = decodeURIComponent(code || "")
    .trim()
    .toUpperCase();

  const admin = createAdminClient();
  const { data: instRow } = normalizedCode
    ? await admin
        .from("institutes")
        .select("id, name, join_code, coaching_type, city, subjects")
        .ilike("join_code", normalizedCode)
        .maybeSingle()
    : { data: null };

  if (!instRow) {
    return (
      <JoinInstituteCard
        institute={null}
        batches={[]}
        isAuthenticated={false}
        isAlreadyConnected={false}
      />
    );
  }

  const institute: PublicInstituteInfo = {
    id: instRow.id,
    name: instRow.name,
    joinCode: instRow.join_code,
    coachingType: instRow.coaching_type ?? "Coaching Institute",
    city: instRow.city ?? null,
    subjects: Array.isArray(instRow.subjects) ? instRow.subjects : [],
  };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { isInstituteOwner } = await resolveAndSyncUserRole(user, supabase);
    if (isInstituteOwner) {
      redirect("/institute/dashboard");
    }
  }

  const [{ data: batchRows }, existingLinkRes, profileRes] = await Promise.all([
    admin
      .from("institute_batches")
      .select("id, name, subject_name, start_time, end_time")
      .eq("institute_id", institute.id)
      .order("created_at", { ascending: false }),
    user
      ? admin
          .from("institute_students")
          .select("id, status")
          .eq("institute_id", institute.id)
          .eq("student_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    user
      ? admin
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const batches: PublicBatchOption[] = (batchRows ?? []).map((b) => ({
    id: b.id,
    name: b.name,
    subjectName: b.subject_name,
    startTime:
      typeof b.start_time === "string" ? b.start_time.slice(0, 5) : "16:00",
    endTime: typeof b.end_time === "string" ? b.end_time.slice(0, 5) : "17:00",
  }));

  const isAlreadyConnected = existingLinkRes.data?.status === "active";
  const isRemoved = existingLinkRes.data?.status === "removed";
  const studentName =
    profileRes.data?.full_name?.trim() ||
    (typeof user?.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : null);

  return (
    <JoinInstituteCard
      institute={institute}
      batches={batches}
      isAuthenticated={Boolean(user)}
      isAlreadyConnected={isAlreadyConnected}
      isRemoved={isRemoved}
      studentName={studentName}
    />
  );
}

export default function JoinInstitutePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#050812] px-4 py-8 text-white sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-violet-600/25 blur-[120px] sm:h-96 sm:w-96" />
        <div className="absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-[125px] sm:h-96 sm:w-96" />
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-purple-600/15 blur-[130px]" />
      </div>

      <div aria-hidden="true" className="h-1" />

      <main className="mx-auto my-auto flex w-full max-w-3xl justify-center">
        <React.Suspense fallback={<JoinLoadingShell />}>
          <JoinInstituteResolver paramsPromise={params} />
        </React.Suspense>
      </main>

      <footer className="mx-auto mt-6 w-full max-w-3xl text-center text-[11px] font-medium tracking-wide text-slate-400/90">
        StudyOS Academic Workspace
      </footer>
    </div>
  );
}
