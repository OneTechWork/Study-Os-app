"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendInstitutePushToStudents } from "@/lib/push/institute-push";
import { fetchAllPaged } from "@/lib/institute/sync-helpers";

export interface DashboardActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

async function getAuthenticatedInstituteOwner() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const admin = createAdminClient();
  const { data: institute } = await admin
    .from("institutes")
    .select("id, name, owner_id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!institute) return null;
  return { user, institute, admin };
}

export async function nudgeAllAtRiskStudentsAction(input: {
  studentIds: string[];
}): Promise<DashboardActionResult> {
  const ctx = await getAuthenticatedInstituteOwner();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const requestedIds = Array.from(
    new Set(
      (input.studentIds ?? [])
        .map((id) => id?.trim())
        .filter((id): id is string => Boolean(id)),
    ),
  );

  if (requestedIds.length === 0) {
    return { success: false, error: "No at-risk students selected." };
  }

  const activeLinks = await fetchAllPaged<{ student_id: string }>(
    (from, to) =>
      ctx.admin
        .from("institute_students")
        .select("student_id")
        .eq("institute_id", ctx.institute.id)
        .eq("status", "active")
        .range(from, to),
  );

  const activeSet = new Set(
    activeLinks.map((row) => String(row.student_id)),
  );
  const validIds = requestedIds.filter((id) => activeSet.has(id));

  if (validIds.length === 0) {
    return {
      success: false,
      error: "No active students in your institute matched the list.",
    };
  }

  const title = `Study Check-In • ${ctx.institute.name}`;
  const body = `${ctx.institute.name}: Log a 30-min Focus block or complete your pending homework in StudyOS today!`;

  for (let i = 0; i < validIds.length; i += 200) {
    const chunk = validIds.slice(i, i + 200);
    const { error: notifErr } = await ctx.admin
      .from("user_notifications")
      .insert(
        chunk.map((studentId) => ({
          user_id: studentId,
          title,
          body,
          category: "institute",
          url: "/dashboard",
        })),
      );

    if (notifErr) {
      return {
        success: false,
        error: "Failed saving nudge alerts to student notification feeds.",
      };
    }
  }

  await sendInstitutePushToStudents(ctx.admin, validIds, {
    title,
    body,
    url: "/dashboard",
    tag: `studyos-at-risk-${Date.now()}`,
  });

  return {
    success: true,
    message: `Sent lock-screen reminder to ${validIds.length} student(s)!`,
  };
}

export async function sendBatchClassAlertAction(input: {
  batchId: string;
}): Promise<DashboardActionResult> {
  const ctx = await getAuthenticatedInstituteOwner();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const cleanBatchId = input.batchId?.trim();
  if (!cleanBatchId) {
    return { success: false, error: "Invalid coaching batch identifier." };
  }

  const { data: batch } = await ctx.admin
    .from("institute_batches")
    .select("id, name, subject_name, start_time, end_time, room")
    .eq("id", cleanBatchId)
    .eq("institute_id", ctx.institute.id)
    .maybeSingle();

  if (!batch) {
    return { success: false, error: "Batch not found in your institute." };
  }

  const [activeLinks, enrollments] = await Promise.all([
    fetchAllPaged<{ student_id: string }>((from, to) =>
      ctx.admin
        .from("institute_students")
        .select("student_id")
        .eq("institute_id", ctx.institute.id)
        .eq("status", "active")
        .range(from, to),
    ),
    fetchAllPaged<{ student_id: string }>((from, to) =>
      ctx.admin
        .from("batch_enrollments")
        .select("student_id")
        .eq("batch_id", batch.id)
        .range(from, to),
    ),
  ]);

  const activeSet = new Set(
    activeLinks.map((row) => String(row.student_id)),
  );
  const targetIds = Array.from(
    new Set(
      enrollments
        .map((row) => String(row.student_id))
        .filter((id) => activeSet.has(id)),
    ),
  );

  if (targetIds.length === 0) {
    return {
      success: false,
      error: "No active students enrolled in this batch yet.",
    };
  }

  const startStr = String(batch.start_time ?? "").slice(0, 5);
  const endStr = String(batch.end_time ?? "").slice(0, 5);
  const title = `Class Reminder: ${batch.name}`;
  const body = `${ctx.institute.name} • ${batch.subject_name} (${startStr}–${endStr})${batch.room ? ` • Room ${batch.room}` : ""}. Be ready on time!`;

  for (let i = 0; i < targetIds.length; i += 200) {
    const chunk = targetIds.slice(i, i + 200);
    const { error: notifErr } = await ctx.admin
      .from("user_notifications")
      .insert(
        chunk.map((studentId) => ({
          user_id: studentId,
          title,
          body,
          category: "timetable",
          url: "/timetable",
        })),
      );

    if (notifErr) {
      return {
        success: false,
        error: "Failed saving class alerts to student notifications.",
      };
    }
  }

  await sendInstitutePushToStudents(ctx.admin, targetIds, {
    title,
    body,
    url: "/timetable",
    tag: `studyos-class-alert-${batch.id}`,
  });

  return {
    success: true,
    message: `Class alert sent to ${targetIds.length} enrolled student(s) in ${batch.name}!`,
  };
}
