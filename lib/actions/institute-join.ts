"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAndSyncUserRole } from "@/lib/auth/resolve-role";
import { syncBatchTimetableToStudent } from "@/lib/institute/sync-helpers";
import { sendInstitutePushToStudents } from "@/lib/push/institute-push";

export interface JoinInstituteResult {
  success: boolean;
  error?: string;
  message?: string;
}

export async function joinInstituteByCodeAction(input: {
  joinCode: string;
  batchId?: string | null;
  rollNo?: string;
}): Promise<JoinInstituteResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Please sign in as a student before connecting to an institute.",
    };
  }

  const { isInstituteOwner } = await resolveAndSyncUserRole(user, supabase);
  if (isInstituteOwner) {
    return {
      success: false,
      error: "Institute accounts cannot join another institute as a student.",
    };
  }

  const normalizedCode = input.joinCode?.trim().toUpperCase();
  if (!normalizedCode) {
    return { success: false, error: "Invalid institute invite code." };
  }

  const admin = createAdminClient();

  const { data: institute, error: instError } = await admin
    .from("institutes")
    .select("id, owner_id, name, join_code")
    .ilike("join_code", normalizedCode)
    .maybeSingle();

  if (instError || !institute) {
    return {
      success: false,
      error: "Invalid or expired institute invite link.",
    };
  }

  const { data: existingLink, error: existingCheckErr } = await admin
    .from("institute_students")
    .select("id, status, roll_no, joined_at")
    .eq("institute_id", institute.id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (existingCheckErr) {
    return { success: false, error: existingCheckErr.message };
  }

  if (existingLink?.status === "removed") {
    return {
      success: false,
      error:
        "You were removed from this institute. Please ask your teacher to reconnect you.",
    };
  }

  const wasAlreadyActive = existingLink?.status === "active";
  const cleanRoll = input.rollNo?.trim().slice(0, 40) || null;
  const resolvedRoll = cleanRoll ?? existingLink?.roll_no ?? null;

  const { error: upsertError } = await admin.from("institute_students").upsert(
    {
      institute_id: institute.id,
      student_id: user.id,
      roll_no: resolvedRoll,
      status: "active",
      connected_via: "invite_link",
      joined_at: existingLink?.joined_at ?? new Date().toISOString(),
    },
    { onConflict: "institute_id,student_id" },
  );

  if (upsertError) {
    return { success: false, error: upsertError.message };
  }

  const cleanBatchId = input.batchId?.trim() || null;
  if (cleanBatchId) {
    const { data: batch } = await admin
      .from("institute_batches")
      .select(
        "id, name, subject_name, color, repeat_days, start_time, end_time, room",
      )
      .eq("id", cleanBatchId)
      .eq("institute_id", institute.id)
      .maybeSingle();

    if (batch) {
      await admin.from("batch_enrollments").upsert(
        {
          batch_id: batch.id,
          student_id: user.id,
        },
        { onConflict: "batch_id,student_id" },
      );

      await syncBatchTimetableToStudent(admin, user.id, batch, institute.name);
    }
  }

  if (!wasAlreadyActive) {
    const { data: studentProfile } = await admin
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    const studentName =
      studentProfile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()
        ? user.user_metadata.full_name.trim()
        : (user.email?.split("@")[0] ?? "A student"));

    await Promise.all([
      admin.from("user_notifications").insert({
        user_id: institute.owner_id,
        title: "New Student Joined",
        body: `${studentName} joined ${institute.name} via invite link`,
        category: "institute",
        url: `/institute/students/${user.id}`,
      }),
      sendInstitutePushToStudents(admin, [institute.owner_id], {
        title: `New Student Joined: ${studentName}`,
        body: `${studentName} connected to ${institute.name} via your invite link.`,
        url: `/institute/students/${user.id}`,
        tag: `institute-join-${institute.id}-${user.id}`,
      }),
    ]);
  }

  revalidatePath("/settings");
  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/students");
  revalidatePath("/institute/batches");

  return {
    success: true,
    message: `Connected to ${institute.name}! Redirecting to your workspace...`,
  };
}
