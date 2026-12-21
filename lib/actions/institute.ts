"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  cleanupStudentInstituteMembership,
  fetchAllPaged,
  normalizeSubjectColor,
  removeBatchTimetableForStudents,
  sanitizeDaysArray,
  syncBatchTimetableToStudent,
} from "@/lib/institute/sync-helpers";
import { updateInstituteProfileAction } from "@/lib/actions/institute-settings";
import { sendInstitutePushToStudents } from "@/lib/push/institute-push";
import type { SubjectColor } from "@/types";

export interface InstituteActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

export interface VerifiedStudentPreview {
  id: string;
  fullName: string;
  className: string | null;
  schoolName: string | null;
  avatarColor: SubjectColor;
  alreadyConnected: boolean;
}

async function getAuthenticatedInstitute() {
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

export async function lookupStudentBySyncKeyAction(rawKey: string): Promise<{
  success: boolean;
  error?: string;
  student?: VerifiedStudentPreview;
}> {
  const ctx = await getAuthenticatedInstitute();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const normalizedKey = rawKey.trim().toUpperCase();
  if (!normalizedKey || normalizedKey.length < 6) {
    return {
      success: false,
      error: "Enter a valid Student Sync Key (e.g. SOS-XXXX-XXX).",
    };
  }

  const { data: studentProfile } = await ctx.admin
    .from("profiles")
    .select("id, full_name, class_name, school_name, avatar_color, role")
    .eq("student_sync_key", normalizedKey)
    .maybeSingle();

  if (!studentProfile || studentProfile.role !== "student") {
    return {
      success: false,
      error:
        "No student account found with this Sync Key. Ask the student to verify their key in Settings.",
    };
  }

  const { data: existingLink } = await ctx.admin
    .from("institute_students")
    .select("id, status")
    .eq("institute_id", ctx.institute.id)
    .eq("student_id", studentProfile.id)
    .maybeSingle();

  return {
    success: true,
    student: {
      id: studentProfile.id,
      fullName: studentProfile.full_name ?? "Student",
      className: studentProfile.class_name ?? null,
      schoolName: studentProfile.school_name ?? null,
      avatarColor: (studentProfile.avatar_color as SubjectColor) || "violet",
      alreadyConnected: existingLink?.status === "active",
    },
  };
}

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export async function connectStudentToInstituteAction(input: {
  studentId: string;
  batchId?: string | null;
  rollNo?: string;
}): Promise<InstituteActionResult> {
  const ctx = await getAuthenticatedInstitute();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const { data: existingLink } = await ctx.admin
    .from("institute_students")
    .select("id, status, roll_no, joined_at")
    .eq("institute_id", ctx.institute.id)
    .eq("student_id", input.studentId)
    .maybeSingle();

  const wasAlreadyActive = existingLink?.status === "active";
  const cleanRoll = input.rollNo?.trim().slice(0, 40) || null;
  const resolvedRoll = cleanRoll ?? existingLink?.roll_no ?? null;

  const { error: linkError } = await ctx.admin
    .from("institute_students")
    .upsert(
      {
        institute_id: ctx.institute.id,
        student_id: input.studentId,
        roll_no: resolvedRoll,
        status: "active",
        connected_via: "sync_key",
        joined_at: existingLink?.joined_at ?? new Date().toISOString(),
      },
      { onConflict: "institute_id,student_id" },
    );

  if (linkError) {
    return { success: false, error: linkError.message };
  }

  if (input.batchId) {
    const { data: batch } = await ctx.admin
      .from("institute_batches")
      .select("*")
      .eq("id", input.batchId)
      .eq("institute_id", ctx.institute.id)
      .maybeSingle();

    if (batch) {
      await ctx.admin.from("batch_enrollments").upsert(
        {
          batch_id: batch.id,
          student_id: input.studentId,
        },
        { onConflict: "batch_id,student_id" },
      );

      await syncBatchTimetableToStudent(
        ctx.admin,
        input.studentId,
        batch,
        ctx.institute.name,
      );
    }
  }

  // Notify student inside their StudyOS notification feed & lock screen on initial connect
  if (!wasAlreadyActive) {
    await Promise.all([
      ctx.admin.from("user_notifications").insert({
        user_id: input.studentId,
        title: `Connected to ${ctx.institute.name}`,
        body: "Your coaching timetable, homework assignments, and exam alerts are now synced.",
        category: "institute",
        url: "/timetable",
      }),
      sendInstitutePushToStudents(ctx.admin, [input.studentId], {
        title: `Connected to ${ctx.institute.name}`,
        body: "Your coaching timetable, homework assignments, and exam alerts are now synced.",
        url: "/timetable",
        tag: `institute-connect-${ctx.institute.id}`,
      }),
    ]);
  }

  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/students");
  revalidatePath("/institute/batches");
  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  revalidatePath("/settings");

  return {
    success: true,
    message: "Student connected and batch schedule synced!",
  };
}

export async function removeStudentFromInstituteAction(
  studentId: string,
): Promise<InstituteActionResult> {
  const ctx = await getAuthenticatedInstitute();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const cleanupRes = await cleanupStudentInstituteMembership(ctx.admin, {
    studentId,
    instituteId: ctx.institute.id,
  });

  if (!cleanupRes.success) {
    return {
      success: false,
      error: cleanupRes.error ?? "Failed disconnecting student.",
    };
  }

  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/students");
  revalidatePath("/institute/batches");
  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  revalidatePath("/settings");

  return { success: true, message: "Student disconnected from institute." };
}

export async function createInstituteBatchAction(input: {
  name: string;
  subjectName: string;
  color: SubjectColor;
  repeatDays: number[];
  startTime: string;
  endTime: string;
  room?: string;
}): Promise<InstituteActionResult> {
  const ctx = await getAuthenticatedInstitute();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const name = input.name.trim();
  const subjectName = input.subjectName.trim();
  if (!name || !subjectName) {
    return { success: false, error: "Batch name and subject are required." };
  }

  const startTime = input.startTime.trim().slice(0, 5);
  const endTime = input.endTime.trim().slice(0, 5);
  if (
    !TIME_24H_REGEX.test(startTime) ||
    !TIME_24H_REGEX.test(endTime) ||
    endTime <= startTime
  ) {
    return {
      success: false,
      error: "End time must be after start time.",
    };
  }

  const repeatDays = sanitizeDaysArray(input.repeatDays, [0, 1, 2, 3, 4, 5]);

  const { error } = await ctx.admin.from("institute_batches").insert({
    institute_id: ctx.institute.id,
    name,
    subject_name: subjectName,
    color: normalizeSubjectColor(input.color),
    repeat_days: repeatDays,
    start_time: startTime,
    end_time: endTime,
    room: input.room?.trim() || null,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/batches");
  revalidatePath("/institute/students");

  return {
    success: true,
    message:
      "Coaching batch created! Enrolled students will auto-receive this schedule.",
  };
}

export async function deleteInstituteBatchAction(
  batchId: string,
): Promise<InstituteActionResult> {
  const ctx = await getAuthenticatedInstitute();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const { error } = await ctx.admin
    .from("institute_batches")
    .delete()
    .eq("id", batchId)
    .eq("institute_id", ctx.institute.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/batches");
  revalidatePath("/institute/students");
  revalidatePath("/institute/analytics");
  revalidatePath("/institute/homework");
  revalidatePath("/institute/exams");
  revalidatePath("/timetable");

  return {
    success: true,
    message: "Batch deleted and removed from student timetables.",
  };
}

export async function updateInstituteBatchAction(input: {
  batchId: string;
  name: string;
  subjectName: string;
  color?: SubjectColor;
  repeatDays: number[];
  startTime: string;
  endTime: string;
  room?: string;
}): Promise<InstituteActionResult> {
  const ctx = await getAuthenticatedInstitute();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const batchId = input.batchId?.trim();
  const name = input.name.trim();
  const subjectName = input.subjectName.trim();
  if (!batchId || !name || !subjectName) {
    return {
      success: false,
      error: "Batch identifier, name, and subject are required.",
    };
  }

  const startTime = input.startTime.trim().slice(0, 5);
  const endTime = input.endTime.trim().slice(0, 5);
  if (
    !TIME_24H_REGEX.test(startTime) ||
    !TIME_24H_REGEX.test(endTime) ||
    endTime <= startTime
  ) {
    return {
      success: false,
      error: "End time must be after start time.",
    };
  }

  const { data: existingBatch, error: fetchError } = await ctx.admin
    .from("institute_batches")
    .select("id, color")
    .eq("id", batchId)
    .eq("institute_id", ctx.institute.id)
    .maybeSingle();

  if (fetchError || !existingBatch) {
    return { success: false, error: "Batch not found in your institute." };
  }

  const repeatDays = sanitizeDaysArray(input.repeatDays);
  const nextColor = normalizeSubjectColor(input.color ?? existingBatch.color);
  const cleanRoom = input.room?.trim() || null;

  const { data: updatedBatch, error: updateError } = await ctx.admin
    .from("institute_batches")
    .update({
      name,
      subject_name: subjectName,
      color: nextColor,
      repeat_days: repeatDays,
      start_time: startTime,
      end_time: endTime,
      room: cleanRoom,
    })
    .eq("id", batchId)
    .eq("institute_id", ctx.institute.id)
    .select("id, name, subject_name, color, repeat_days, start_time, end_time, room")
    .single();

  if (updateError || !updatedBatch) {
    return {
      success: false,
      error: updateError?.message ?? "Unable to update batch.",
    };
  }

  const [enrolledRows, activeLinks] = await Promise.all([
    fetchAllPaged<{ student_id: string }>((from, to) =>
      ctx.admin
        .from("batch_enrollments")
        .select("student_id")
        .eq("batch_id", batchId)
        .range(from, to),
    ),
    fetchAllPaged<{ student_id: string }>((from, to) =>
      ctx.admin
        .from("institute_students")
        .select("student_id")
        .eq("institute_id", ctx.institute.id)
        .eq("status", "active")
        .range(from, to),
    ),
  ]);

  const activeSet = new Set(
    activeLinks.map((row) => String(row.student_id)),
  );
  const enrolledStudentIds = Array.from(
    new Set(
      enrolledRows
        .map((row) => String(row.student_id))
        .filter((id) => activeSet.has(id)),
    ),
  );

  for (let i = 0; i < enrolledStudentIds.length; i += 15) {
    const chunk = enrolledStudentIds.slice(i, i + 15);
    await Promise.all(
      chunk.map((studentId) =>
        syncBatchTimetableToStudent(
          ctx.admin,
          studentId,
          updatedBatch,
          ctx.institute.name,
        ),
      ),
    );
  }

  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/batches");
  revalidatePath("/institute/students");
  revalidatePath("/timetable");

  return {
    success: true,
    message:
      enrolledStudentIds.length > 0
        ? `Batch updated and re-synced to ${enrolledStudentIds.length} student timetable(s).`
        : "Batch updated successfully.",
  };
}

export async function updateBatchEnrollmentsAction(input: {
  batchId: string;
  studentIds: string[];
}): Promise<InstituteActionResult> {
  const ctx = await getAuthenticatedInstitute();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const batchId = input.batchId?.trim();
  if (!batchId) {
    return { success: false, error: "Invalid batch identifier." };
  }

  const { data: batch, error: batchError } = await ctx.admin
    .from("institute_batches")
    .select("id, name, subject_name, color, repeat_days, start_time, end_time, room")
    .eq("id", batchId)
    .eq("institute_id", ctx.institute.id)
    .maybeSingle();

  if (batchError || !batch) {
    return { success: false, error: "Batch not found in your institute." };
  }

  const [activeLinks, currentEnrollments] = await Promise.all([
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
  const nextIds = Array.from(
    new Set(
      (input.studentIds ?? [])
        .map((id) => String(id).trim())
        .filter((id) => activeSet.has(id)),
    ),
  );
  const nextSet = new Set(nextIds);

  const currentIds = Array.from(
    new Set(currentEnrollments.map((row) => String(row.student_id))),
  );
  const currentSet = new Set(currentIds);

  const addedIds = nextIds.filter((id) => !currentSet.has(id));
  const removedIds = currentIds.filter((id) => !nextSet.has(id));

  if (addedIds.length > 0) {
    for (let i = 0; i < addedIds.length; i += 200) {
      const chunk = addedIds.slice(i, i + 200);
      const { error: upsertError } = await ctx.admin
        .from("batch_enrollments")
        .upsert(
          chunk.map((studentId) => ({
            batch_id: batch.id,
            student_id: studentId,
          })),
          { onConflict: "batch_id,student_id" },
        );

      if (upsertError) {
        return { success: false, error: upsertError.message };
      }
    }

    for (let i = 0; i < addedIds.length; i += 15) {
      const chunk = addedIds.slice(i, i + 15);
      await Promise.all(
        chunk.map((studentId) =>
          syncBatchTimetableToStudent(
            ctx.admin,
            studentId,
            batch,
            ctx.institute.name,
          ),
        ),
      );
    }

    for (let i = 0; i < addedIds.length; i += 200) {
      const chunk = addedIds.slice(i, i + 200);
      await ctx.admin.from("user_notifications").insert(
        chunk.map((studentId) => ({
          user_id: studentId,
          title: `Added to ${batch.name}`,
          body: `${batch.subject_name} (${String(batch.start_time).slice(0, 5)} – ${String(batch.end_time).slice(0, 5)}) synced to your timetable.`,
          category: "timetable",
          url: "/timetable",
        })),
      );
    }

    await sendInstitutePushToStudents(ctx.admin, addedIds, {
      title: `Added to ${batch.name}`,
      body: `${batch.subject_name} (${String(batch.start_time).slice(0, 5)} – ${String(batch.end_time).slice(0, 5)}) synced to your timetable.`,
      url: "/timetable",
      tag: `institute-batch-${batch.id}`,
    });
  }

  if (removedIds.length > 0) {
    for (let i = 0; i < removedIds.length; i += 150) {
      const chunk = removedIds.slice(i, i + 150);
      const { error: deleteEnrollError } = await ctx.admin
        .from("batch_enrollments")
        .delete()
        .eq("batch_id", batch.id)
        .in("student_id", chunk);

      if (deleteEnrollError) {
        return { success: false, error: deleteEnrollError.message };
      }
    }

    await removeBatchTimetableForStudents(ctx.admin, removedIds, batch.id);
  }

  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/batches");
  revalidatePath("/institute/students");
  revalidatePath("/timetable");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: `Enrollments saved (${nextIds.length} enrolled, +${addedIds.length} added, -${removedIds.length} removed).`,
  };
}

export async function updateInstituteSettingsAction(input: {
  name: string;
  teacherName: string;
  coachingType: string;
  city?: string;
  subjects?: string;
  bio?: string;
  avatarColor?: SubjectColor;
}): Promise<InstituteActionResult> {
  return updateInstituteProfileAction(input);
}

export async function rotateInstituteJoinCodeAction(): Promise<
  InstituteActionResult & { joinCode?: string }
> {
  const ctx = await getAuthenticatedInstitute();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  let newCode: string | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data: generated } = await ctx.admin.rpc("generate_studyos_code", {
      p_prefix: "INST",
      p_len: 6,
    });
    if (typeof generated !== "string" || !generated.trim()) continue;
    const candidate = generated.trim().toUpperCase();

    const { data: collision } = await ctx.admin
      .from("institutes")
      .select("id")
      .eq("join_code", candidate)
      .maybeSingle();

    if (!collision) {
      newCode = candidate;
      break;
    }
  }

  if (!newCode) {
    return {
      success: false,
      error: "Unable to generate a unique Join Code right now. Please try again.",
    };
  }

  const { error } = await ctx.admin
    .from("institutes")
    .update({ join_code: newCode })
    .eq("id", ctx.institute.id)
    .eq("owner_id", ctx.user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/(institute)", "layout");
  revalidatePath("/institute/settings");
  revalidatePath("/institute/dashboard");

  return {
    success: true,
    joinCode: newCode,
    message:
      "New Institute Join Code generated. Previous invite link is now inactive.",
  };
}
