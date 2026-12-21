"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendInstitutePushToStudents } from "@/lib/push/institute-push";
import {
  fetchAllPaged,
  removeBatchTimetableForStudents,
  syncBatchTimetableToStudent,
} from "@/lib/institute/sync-helpers";

export interface StudentActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

async function verifyActiveInstituteStudent(studentId: string) {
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

  const cleanStudentId = studentId?.trim();
  if (!cleanStudentId) return null;

  const { data: membership } = await admin
    .from("institute_students")
    .select("id, status")
    .eq("institute_id", institute.id)
    .eq("student_id", cleanStudentId)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) return null;

  return { user, institute, admin, studentId: cleanStudentId };
}

export async function sendPersonalStudentPushAction(input: {
  studentId: string;
  title: string;
  message: string;
}): Promise<StudentActionResult> {
  const ctx = await verifyActiveInstituteStudent(input.studentId);
  if (!ctx) {
    return {
      success: false,
      error: "Unauthorized or student is not active in your institute.",
    };
  }

  const title = input.title.trim();
  const message = input.message.trim();

  if (title.length < 2 || title.length > 120) {
    return {
      success: false,
      error: "Title must be between 2 and 120 characters.",
    };
  }

  if (message.length < 2 || message.length > 500) {
    return {
      success: false,
      error: "Message must be between 2 and 500 characters.",
    };
  }

  const { error: notifError } = await ctx.admin
    .from("user_notifications")
    .insert({
      user_id: ctx.studentId,
      title,
      body: `${ctx.institute.name}: ${message}`,
      category: "institute",
      url: "/dashboard",
    });

  if (notifError) {
    return {
      success: false,
      error: "Failed to save notification to student feed.",
    };
  }

  await sendInstitutePushToStudents(ctx.admin, [ctx.studentId], {
    title,
    body: `${ctx.institute.name}: ${message}`,
    url: "/dashboard",
    tag: "institute-personal-note",
  });

  return {
    success: true,
    message: "Personal push alert sent to student's device!",
  };
}

export async function sendBulkStudentPushAction(input: {
  studentIds: string[];
  title: string;
  message: string;
}): Promise<StudentActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const admin = createAdminClient();
  const { data: institute } = await admin
    .from("institutes")
    .select("id, name, owner_id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!institute) {
    return { success: false, error: "Institute record not found." };
  }

  const title = input.title.trim();
  const message = input.message.trim();

  if (title.length < 2 || title.length > 120) {
    return {
      success: false,
      error: "Title must be between 2 and 120 characters.",
    };
  }

  if (message.length < 2 || message.length > 500) {
    return {
      success: false,
      error: "Message must be between 2 and 500 characters.",
    };
  }

  const requestedIds = Array.from(
    new Set(
      (input.studentIds ?? [])
        .map((id) => id?.trim())
        .filter((id): id is string => Boolean(id)),
    ),
  );

  if (requestedIds.length === 0) {
    return { success: false, error: "No target students selected." };
  }

  const activeRows = await fetchAllPaged<{ student_id: string }>((from, to) =>
    admin
      .from("institute_students")
      .select("student_id")
      .eq("institute_id", institute.id)
      .eq("status", "active")
      .range(from, to),
  );

  const activeSet = new Set(activeRows.map((r) => String(r.student_id)));
  const validTargetIds = requestedIds.filter((id) => activeSet.has(id));

  if (validTargetIds.length === 0) {
    return {
      success: false,
      error: "No active institute students matched the selection.",
    };
  }

  const fullBody = `${institute.name}: ${message}`;
  for (let i = 0; i < validTargetIds.length; i += 200) {
    const chunk = validTargetIds.slice(i, i + 200);
    const { error: notifErr } = await admin.from("user_notifications").insert(
      chunk.map((studentId) => ({
        user_id: studentId,
        title,
        body: fullBody,
        category: "institute",
        url: "/dashboard",
      })),
    );
    if (notifErr) {
      return {
        success: false,
        error: "Failed to save bulk alerts to student feeds.",
      };
    }
  }

  const pushResult = await sendInstitutePushToStudents(admin, validTargetIds, {
    title,
    body: fullBody,
    url: "/dashboard",
    tag: `institute-bulk-${Date.now()}`,
  });

  const pushSuffix =
    pushResult.sentCount > 0
      ? ` (${pushResult.sentCount} browser push alert${pushResult.sentCount === 1 ? "" : "s"} delivered)`
      : " (saved to in-app notifications)";

  return {
    success: true,
    message: `Sent nudge to ${validTargetIds.length} student(s)${pushSuffix}.`,
  };
}

export async function updateStudentRollNoAction(input: {
  studentId: string;
  rollNo: string;
}): Promise<StudentActionResult> {
  const ctx = await verifyActiveInstituteStudent(input.studentId);
  if (!ctx) {
    return {
      success: false,
      error: "Unauthorized or student is not active in your institute.",
    };
  }

  const cleanRoll = input.rollNo.trim();
  if (cleanRoll.length > 40) {
    return {
      success: false,
      error: "Roll number cannot exceed 40 characters.",
    };
  }

  const { error } = await ctx.admin
    .from("institute_students")
    .update({ roll_no: cleanRoll.length > 0 ? cleanRoll : null })
    .eq("institute_id", ctx.institute.id)
    .eq("student_id", ctx.studentId)
    .eq("status", "active");

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/institute/students");
  revalidatePath(`/institute/students/${ctx.studentId}`);
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/analytics");
  revalidatePath("/institute/homework");
  revalidatePath("/institute/exams");
  revalidatePath("/institute/batches");

  return {
    success: true,
    message: cleanRoll
      ? `Roll number updated to #${cleanRoll}.`
      : "Roll number cleared.",
  };
}

export async function remindSingleStudentBroadcastAction(input: {
  studentId: string;
  broadcastId: string;
}): Promise<StudentActionResult> {
  const ctx = await verifyActiveInstituteStudent(input.studentId);
  if (!ctx) {
    return {
      success: false,
      error: "Unauthorized or student is not active in your institute.",
    };
  }

  const cleanBroadcastId = input.broadcastId?.trim();
  if (!cleanBroadcastId) {
    return { success: false, error: "Invalid assignment identifier." };
  }

  const [{ data: broadcast }, { data: linkRow }] = await Promise.all([
    ctx.admin
      .from("institute_broadcasts")
      .select("id, type, title, subject_name, due_date, exam_date")
      .eq("id", cleanBroadcastId)
      .eq("institute_id", ctx.institute.id)
      .maybeSingle(),
    ctx.admin
      .from("broadcast_student_links")
      .select("id")
      .eq("broadcast_id", cleanBroadcastId)
      .eq("student_id", ctx.studentId)
      .maybeSingle(),
  ]);

  if (!broadcast || !linkRow) {
    return {
      success: false,
      error: "Broadcast assignment not found for this student.",
    };
  }

  const isTest = broadcast.type === "test";
  const category = isTest ? "exam" : "homework";
  const url = isTest ? "/exams" : "/tasks";

  const title = isTest
    ? `Revision Reminder: ${broadcast.title}`
    : `Reminder: ${broadcast.title}`;
  const body = isTest
    ? `${ctx.institute.name} • Review remaining chapters in ${broadcast.subject_name || "your test"}${broadcast.exam_date ? ` (${broadcast.exam_date})` : ""} inside StudyOS Exams.`
    : `${ctx.institute.name} • Please complete your pending ${broadcast.subject_name || "assignment"}${broadcast.due_date ? ` (Due ${broadcast.due_date})` : ""}.`;

  const { error: notifErr } = await ctx.admin
    .from("user_notifications")
    .insert({
      user_id: ctx.studentId,
      title,
      body,
      category,
      url,
    });

  if (notifErr) {
    return {
      success: false,
      error: "Failed to save reminder to student notifications.",
    };
  }

  await sendInstitutePushToStudents(ctx.admin, [ctx.studentId], {
    title,
    body,
    url,
    tag: `studyos-single-remind-${broadcast.id}`,
  });

  return {
    success: true,
    message: "Reminder sent to student's device!",
  };
}

export async function updateStudentBatchesAndRollAction(input: {
  studentId: string;
  rollNo: string;
  batchIds: string[];
}): Promise<StudentActionResult> {
  const ctx = await verifyActiveInstituteStudent(input.studentId);
  if (!ctx) {
    return {
      success: false,
      error: "Unauthorized or student is not active in your institute.",
    };
  }

  const cleanRoll = input.rollNo.trim();
  if (cleanRoll.length > 40) {
    return {
      success: false,
      error: "Roll number cannot exceed 40 characters.",
    };
  }

  const { error: rollErr } = await ctx.admin
    .from("institute_students")
    .update({ roll_no: cleanRoll.length > 0 ? cleanRoll : null })
    .eq("institute_id", ctx.institute.id)
    .eq("student_id", ctx.studentId)
    .eq("status", "active");

  if (rollErr) {
    return { success: false, error: rollErr.message };
  }

  const { data: instBatches, error: batchFetchErr } = await ctx.admin
    .from("institute_batches")
    .select(
      "id, name, subject_name, color, repeat_days, start_time, end_time, room",
    )
    .eq("institute_id", ctx.institute.id);

  if (batchFetchErr) {
    return { success: false, error: batchFetchErr.message };
  }

  const ownedBatchMap = new Map(
    (instBatches ?? []).map((b) => [String(b.id), b]),
  );
  const ownedBatchIds = Array.from(ownedBatchMap.keys());

  const { data: currentEnrollments } =
    ownedBatchIds.length > 0
      ? await ctx.admin
          .from("batch_enrollments")
          .select("batch_id")
          .eq("student_id", ctx.studentId)
          .in("batch_id", ownedBatchIds)
      : { data: [] };

  const currentSet = new Set(
    (currentEnrollments ?? []).map((row) => String(row.batch_id)),
  );
  const nextSet = new Set(
    (input.batchIds ?? [])
      .map((id) => String(id).trim())
      .filter((id) => ownedBatchMap.has(id)),
  );

  const addedIds = Array.from(nextSet).filter((id) => !currentSet.has(id));
  const removedIds = Array.from(currentSet).filter((id) => !nextSet.has(id));

  if (addedIds.length > 0) {
    const { error: enrollErr } = await ctx.admin
      .from("batch_enrollments")
      .upsert(
        addedIds.map((batchId) => ({
          batch_id: batchId,
          student_id: ctx.studentId,
        })),
        { onConflict: "batch_id,student_id" },
      );

    if (enrollErr) {
      return { success: false, error: enrollErr.message };
    }

    await Promise.all(
      addedIds.map((batchId) => {
        const batch = ownedBatchMap.get(batchId)!;
        return syncBatchTimetableToStudent(
          ctx.admin,
          ctx.studentId,
          batch,
          ctx.institute.name,
        );
      }),
    );

    const addedNames = addedIds
      .map((id) => ownedBatchMap.get(id)?.name)
      .filter(Boolean)
      .join(", ");

    await ctx.admin.from("user_notifications").insert({
      user_id: ctx.studentId,
      title: `Enrolled in ${addedIds.length > 1 ? "New Batches" : addedNames || "Coaching Batch"}`,
      body: `${ctx.institute.name} synced ${addedNames || "your batch"} to your StudyOS Timetable.`,
      category: "timetable",
      url: "/timetable",
    });
  }

  if (removedIds.length > 0) {
    const { error: removeErr } = await ctx.admin
      .from("batch_enrollments")
      .delete()
      .eq("student_id", ctx.studentId)
      .in("batch_id", removedIds);

    if (removeErr) {
      return { success: false, error: removeErr.message };
    }

    await Promise.all(
      removedIds.map((batchId) =>
        removeBatchTimetableForStudents(ctx.admin, [ctx.studentId], batchId),
      ),
    );
  }

  revalidatePath("/institute/students");
  revalidatePath(`/institute/students/${ctx.studentId}`);
  revalidatePath("/institute/batches");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/analytics");
  revalidatePath("/timetable");

  return {
    success: true,
    message: "Student roll number and batch enrollments updated.",
  };
}
