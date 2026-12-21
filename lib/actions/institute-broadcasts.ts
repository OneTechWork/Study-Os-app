"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getInstituteRequestTimeZone } from "@/lib/timezone-server";
import { getDateKeyInTimeZone, getZonedDateParts } from "@/lib/date-utils";
import { sendInstitutePushToStudents } from "@/lib/push/institute-push";
import {
  fetchAllPaged,
  fetchByIdChunks,
  matchStudentSubjectMap,
  resolveTargetStudentIds,
  sanitizeDaysArray,
  type BroadcastTargetMode,
} from "@/lib/institute/sync-helpers";
import type { TaskPriority } from "@/types";

export interface BroadcastActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

async function getAuthenticatedInstituteContext() {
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

export async function createHomeworkBroadcastAction(input: {
  type: "homework" | "routine";
  title: string;
  description?: string;
  subjectName: string;
  priority: TaskPriority;
  dueDate?: string;
  repeatDays?: number[];
  targetMode: BroadcastTargetMode;
  batchId?: string | null;
  selectedStudentIds?: string[];
}): Promise<BroadcastActionResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const type = input.type === "routine" ? "routine" : "homework";
  const title = input.title.trim();
  const subjectName = input.subjectName.trim();
  const rawDescription = input.description?.trim() ?? "";

  if (title.length < 2 || title.length > 140) {
    return {
      success: false,
      error: "Title must be between 2 and 140 characters.",
    };
  }

  if (subjectName.length < 1 || subjectName.length > 80) {
    return {
      success: false,
      error: "Please enter a valid subject name.",
    };
  }

  if (rawDescription.length > 900) {
    return {
      success: false,
      error: "Description cannot exceed 900 characters.",
    };
  }

  const priority: TaskPriority =
    input.priority === "low" || input.priority === "high"
      ? input.priority
      : "medium";

  const cleanDueDate = input.dueDate?.trim() || "";
  if (
    type === "homework" &&
    cleanDueDate.length > 0 &&
    !DATE_ISO_REGEX.test(cleanDueDate)
  ) {
    return { success: false, error: "Please choose a valid due date." };
  }

  const repeatDays =
    type === "routine" ? sanitizeDaysArray(input.repeatDays) : null;
  if (type === "routine" && (!repeatDays || repeatDays.length === 0)) {
    return {
      success: false,
      error: "Select at least one weekday for a Daily Routine.",
    };
  }

  const targetMode: BroadcastTargetMode =
    input.targetMode === "batch" || input.targetMode === "selected"
      ? input.targetMode
      : "all";

  const targetStudentIds = await resolveTargetStudentIds(
    ctx.admin,
    ctx.institute.id,
    targetMode,
    input.batchId,
    input.selectedStudentIds,
  );

  if (targetStudentIds.length === 0) {
    return {
      success: false,
      error: "No active students selected for this target.",
    };
  }

  const { data: broadcast, error: broadcastError } = await ctx.admin
    .from("institute_broadcasts")
    .insert({
      institute_id: ctx.institute.id,
      batch_id: targetMode === "batch" ? input.batchId || null : null,
      target_mode: targetMode,
      target_student_ids: targetMode === "selected" ? targetStudentIds : [],
      type,
      title,
      description: rawDescription || null,
      subject_name: subjectName,
      priority,
      due_date: type === "homework" && cleanDueDate ? cleanDueDate : null,
      repeat_days: repeatDays,
    })
    .select("id")
    .single();

  if (broadcastError || !broadcast) {
    return {
      success: false,
      error: broadcastError?.message ?? "Failed to create broadcast record.",
    };
  }

  const subjectByStudent = await matchStudentSubjectMap(
    ctx.admin,
    targetStudentIds,
    subjectName,
  );

  const taskDescription = rawDescription
    ? `${rawDescription} (${subjectName} • ${ctx.institute.name})`.slice(
        0,
        1000,
      )
    : `${subjectName} • Assigned by ${ctx.institute.name}`.slice(0, 1000);

  const taskPayloads = targetStudentIds.map((studentId) => ({
    user_id: studentId,
    subject_id: subjectByStudent.get(studentId) ?? null,
    broadcast_id: broadcast.id,
    institute_name: ctx.institute.name,
    title,
    description: taskDescription,
    due_date: type === "homework" && cleanDueDate ? cleanDueDate : null,
    priority,
    status: "pending",
    repeat_days: repeatDays,
    last_completed_date: null,
  }));

  const insertedTasks: Array<{ id: string; user_id: string }> = [];
  for (let i = 0; i < taskPayloads.length; i += 200) {
    const chunk = taskPayloads.slice(i, i + 200);
    const { data: chunkInserted, error: tasksError } = await ctx.admin
      .from("tasks")
      .insert(chunk)
      .select("id, user_id");

    if (tasksError || !chunkInserted) {
      await ctx.admin
        .from("institute_broadcasts")
        .delete()
        .eq("id", broadcast.id);

      return {
        success: false,
        error: tasksError?.message ?? "Unable to push tasks to student accounts.",
      };
    }
    insertedTasks.push(...chunkInserted);
  }

  const linkRows = insertedTasks.map((t) => ({
    broadcast_id: broadcast.id,
    student_id: t.user_id,
    linked_task_id: t.id,
    status: "pending",
    readiness_percent: 0,
  }));

  for (let i = 0; i < linkRows.length; i += 200) {
    const chunk = linkRows.slice(i, i + 200);
    const { error: linksError } = await ctx.admin
      .from("broadcast_student_links")
      .insert(chunk);

    if (linksError) {
      await ctx.admin
        .from("institute_broadcasts")
        .delete()
        .eq("id", broadcast.id);

      return {
        success: false,
        error: linksError.message,
      };
    }
  }

  const notifTitle =
    type === "routine" ? `New Daily Routine: ${title}` : `New Homework: ${title}`;
  const notifBody =
    type === "routine"
      ? `${ctx.institute.name} • ${subjectName} auto-resetting routine added.`
      : `${ctx.institute.name} • ${subjectName}${cleanDueDate ? ` • Due ${cleanDueDate}` : ""}`;

  for (let i = 0; i < targetStudentIds.length; i += 200) {
    const chunk = targetStudentIds.slice(i, i + 200);
    await ctx.admin.from("user_notifications").insert(
      chunk.map((studentId) => ({
        user_id: studentId,
        title: notifTitle,
        body: notifBody,
        category: "homework",
        url: "/tasks",
      })),
    );
  }

  await sendInstitutePushToStudents(ctx.admin, targetStudentIds, {
    title: notifTitle,
    body: notifBody,
    url: "/tasks",
    tag: `studyos-hw-${broadcast.id}`,
  });

  revalidatePath("/institute/homework");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/students");
  revalidatePath("/tasks");
  revalidatePath("/dashboard");

  return {
    success: true,
    message:
      type === "routine"
        ? `Daily Routine synced to ${targetStudentIds.length} student(s)!`
        : `Homework pushed to ${targetStudentIds.length} student(s)!`,
  };
}

export async function remindPendingHomeworkAction(
  broadcastId: string,
  options?: { targetStudentIds?: string[] },
): Promise<BroadcastActionResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const cleanId = broadcastId?.trim();
  if (!cleanId) {
    return { success: false, error: "Invalid broadcast identifier." };
  }

  const { data: broadcast } = await ctx.admin
    .from("institute_broadcasts")
    .select("id, type, title, subject_name, due_date, repeat_days")
    .eq("id", cleanId)
    .eq("institute_id", ctx.institute.id)
    .maybeSingle();

  if (!broadcast) {
    return { success: false, error: "Homework broadcast not found." };
  }

  const [activeLinks, linkRows, { data: teacherProf }] = await Promise.all([
    fetchAllPaged<{ student_id: string }>((from, to) =>
      ctx.admin
        .from("institute_students")
        .select("student_id")
        .eq("institute_id", ctx.institute.id)
        .eq("status", "active")
        .range(from, to),
    ),
    fetchAllPaged<{
      student_id: string;
      linked_task_id: string | null;
      status: string;
    }>((from, to) =>
      ctx.admin
        .from("broadcast_student_links")
        .select("student_id, linked_task_id, status")
        .eq("broadcast_id", broadcast.id)
        .range(from, to),
    ),
    ctx.admin
      .from("profiles")
      .select("timezone")
      .eq("id", ctx.user.id)
      .maybeSingle(),
  ]);

  const activeSet = new Set(activeLinks.map((s) => String(s.student_id)));
  const optionalFilterSet =
    options?.targetStudentIds && options.targetStudentIds.length > 0
      ? new Set(
          options.targetStudentIds
            .map((id) => id?.trim())
            .filter((id): id is string => Boolean(id)),
        )
      : null;

  const safeTz = await getInstituteRequestTimeZone(teacherProf?.timezone);
  const nowParts = getZonedDateParts(new Date(), safeTz);
  const todayKey = nowParts.dateKey;
  const todayMondayIdx = nowParts.mondayIndex;

  if (broadcast.type === "routine") {
    const routineDays =
      Array.isArray(broadcast.repeat_days) && broadcast.repeat_days.length > 0
        ? sanitizeDaysArray(broadcast.repeat_days, [])
        : [0, 1, 2, 3, 4, 5, 6];
    if (!routineDays.includes(todayMondayIdx)) {
      return {
        success: true,
        message: "This daily routine is not scheduled for today.",
      };
    }
  }

  const activeBroadcastLinks = linkRows.filter((l) => {
    const sid = String(l.student_id);
    if (!activeSet.has(sid)) return false;
    if (optionalFilterSet && !optionalFilterSet.has(sid)) return false;
    return true;
  });

  let pendingStudentIds: string[] = [];

  if (broadcast.type === "routine") {
    const taskIds = activeBroadcastLinks
      .map((l) => l.linked_task_id)
      .filter((id): id is string => typeof id === "string" && id.length > 0);

    const tasks = await fetchByIdChunks(taskIds, (chunk, from, to) =>
      ctx.admin
        .from("tasks")
        .select("id, last_completed_date")
        .in("id", chunk)
        .range(from, to),
    );

    const taskDateMap = new Map(
      tasks.map((t) => [String(t.id), t.last_completed_date]),
    );

    pendingStudentIds = activeBroadcastLinks
      .filter((l) => {
        if (l.linked_task_id) {
          return taskDateMap.get(String(l.linked_task_id)) !== todayKey;
        }
        return l.status !== "completed";
      })
      .map((l) => String(l.student_id));
  } else {
    pendingStudentIds = activeBroadcastLinks
      .filter((l) => l.status === "pending")
      .map((l) => String(l.student_id));
  }

  pendingStudentIds = Array.from(new Set(pendingStudentIds));

  if (pendingStudentIds.length === 0) {
    return {
      success: true,
      message: optionalFilterSet
        ? "All students in this batch view have completed this assignment!"
        : "All students have already completed this assignment!",
    };
  }

  const reminderTitle = `Reminder: ${broadcast.title}`;
  const reminderBody = `${ctx.institute.name} • Please complete your pending ${broadcast.subject_name || "assignment"}${broadcast.due_date ? ` (Due ${broadcast.due_date})` : ""}.`;

  for (let i = 0; i < pendingStudentIds.length; i += 200) {
    const chunk = pendingStudentIds.slice(i, i + 200);
    await ctx.admin.from("user_notifications").insert(
      chunk.map((studentId) => ({
        user_id: studentId,
        title: reminderTitle,
        body: reminderBody,
        category: "homework",
        url: "/tasks",
      })),
    );
  }

  await sendInstitutePushToStudents(ctx.admin, pendingStudentIds, {
    title: reminderTitle,
    body: reminderBody,
    url: "/tasks",
    tag: `studyos-hw-remind-${broadcast.id}`,
  });

  return {
    success: true,
    message: `Reminder pushed to ${pendingStudentIds.length} pending student(s)!`,
  };
}

export async function deleteInstituteBroadcastAction(
  broadcastId: string,
): Promise<BroadcastActionResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const cleanId = broadcastId?.trim();
  if (!cleanId) {
    return { success: false, error: "Invalid broadcast identifier." };
  }

  const { error } = await ctx.admin
    .from("institute_broadcasts")
    .delete()
    .eq("id", cleanId)
    .eq("institute_id", ctx.institute.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/institute/homework");
  revalidatePath("/institute/exams");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/students");
  revalidatePath("/tasks");
  revalidatePath("/exams");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Broadcast removed and synced items cleaned up.",
  };
}

export async function createTestBroadcastAction(input: {
  title: string;
  subjectName: string;
  examDate: string;
  startTime?: string | null;
  room?: string;
  chapters: string[];
  targetMode: BroadcastTargetMode;
  batchId?: string | null;
  selectedStudentIds?: string[];
}): Promise<BroadcastActionResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const title = input.title.trim();
  const subjectName = input.subjectName.trim();
  const examDate = input.examDate.trim();
  const rawTime = input.startTime ? input.startTime.trim().slice(0, 5) : "";
  const room = input.room?.trim() ?? "";

  if (title.length < 2 || title.length > 140) {
    return {
      success: false,
      error: "Test title must be between 2 and 140 characters.",
    };
  }

  if (subjectName.length < 1 || subjectName.length > 80) {
    return {
      success: false,
      error: "Please enter a valid subject name.",
    };
  }

  if (!DATE_ISO_REGEX.test(examDate)) {
    return { success: false, error: "Please select a valid exam date." };
  }

  if (rawTime.length > 0 && !TIME_24H_REGEX.test(rawTime)) {
    return { success: false, error: "Please enter a valid start time." };
  }

  if (room.length > 60) {
    return {
      success: false,
      error: "Room / exam hall cannot exceed 60 characters.",
    };
  }

  const cleanedChapters = Array.from(
    new Set(
      (input.chapters ?? [])
        .map((c) => String(c).trim().slice(0, 120))
        .filter((c) => c.length > 0),
    ),
  );

  if (cleanedChapters.length === 0) {
    return {
      success: false,
      error: "Add at least one syllabus chapter for this test.",
    };
  }

  // Matches `lib/actions/exams.ts` + `SyllabusChecklistModal` schema (`done: boolean`)
  const chaptersPayload = cleanedChapters.map((chapterTitle) => ({
    id: randomUUID(),
    title: chapterTitle,
    done: false,
  }));

  const examNotesJson = JSON.stringify({
    notes: `Coaching Test • ${ctx.institute.name} (${subjectName})`,
    chapters: chaptersPayload,
  });

  if (examNotesJson.length > 3950) {
    return {
      success: false,
      error:
        "Too many or overly long chapters. Keep total syllabus chapters concise.",
    };
  }

  const targetMode: BroadcastTargetMode =
    input.targetMode === "batch" || input.targetMode === "selected"
      ? input.targetMode
      : "all";

  const targetStudentIds = await resolveTargetStudentIds(
    ctx.admin,
    ctx.institute.id,
    targetMode,
    input.batchId,
    input.selectedStudentIds,
  );

  if (targetStudentIds.length === 0) {
    return {
      success: false,
      error: "No active students selected for this target.",
    };
  }

  const { data: broadcast, error: broadcastError } = await ctx.admin
    .from("institute_broadcasts")
    .insert({
      institute_id: ctx.institute.id,
      batch_id: targetMode === "batch" ? input.batchId || null : null,
      target_mode: targetMode,
      target_student_ids: targetMode === "selected" ? targetStudentIds : [],
      type: "test",
      title,
      subject_name: subjectName,
      exam_date: examDate,
      start_time: rawTime || null,
      room: room || null,
      syllabus_chapters: chaptersPayload,
    })
    .select("id")
    .single();

  if (broadcastError || !broadcast) {
    return {
      success: false,
      error: broadcastError?.message ?? "Failed to create test broadcast.",
    };
  }

  const subjectByStudent = await matchStudentSubjectMap(
    ctx.admin,
    targetStudentIds,
    subjectName,
  );

  const examPayloads = targetStudentIds.map((studentId) => ({
    user_id: studentId,
    subject_id: subjectByStudent.get(studentId) ?? null,
    broadcast_id: broadcast.id,
    institute_name: ctx.institute.name,
    title,
    exam_date: examDate,
    start_time: rawTime || null,
    room: room || null,
    syllabus_notes: examNotesJson,
    readiness_percent: 0,
  }));

  const insertedExams: Array<{ id: string; user_id: string }> = [];
  for (let i = 0; i < examPayloads.length; i += 200) {
    const chunk = examPayloads.slice(i, i + 200);
    const { data: chunkInserted, error: examsError } = await ctx.admin
      .from("exams")
      .insert(chunk)
      .select("id, user_id");

    if (examsError || !chunkInserted) {
      await ctx.admin
        .from("institute_broadcasts")
        .delete()
        .eq("id", broadcast.id);

      return {
        success: false,
        error: examsError?.message ?? "Unable to push test to student accounts.",
      };
    }
    insertedExams.push(...chunkInserted);
  }

  const linkRows = insertedExams.map((e) => ({
    broadcast_id: broadcast.id,
    student_id: e.user_id,
    linked_exam_id: e.id,
    status: "pending",
    readiness_percent: 0,
  }));

  for (let i = 0; i < linkRows.length; i += 200) {
    const chunk = linkRows.slice(i, i + 200);
    const { error: linksError } = await ctx.admin
      .from("broadcast_student_links")
      .insert(chunk);

    if (linksError) {
      await ctx.admin
        .from("institute_broadcasts")
        .delete()
        .eq("id", broadcast.id);

      return { success: false, error: linksError.message };
    }
  }

  const notifTitle = `New Coaching Test: ${title}`;
  const notifBody = `${ctx.institute.name} • ${subjectName} on ${examDate}${rawTime ? ` at ${rawTime}` : ""}${room ? ` • ${room}` : ""}`;

  for (let i = 0; i < targetStudentIds.length; i += 200) {
    const chunk = targetStudentIds.slice(i, i + 200);
    await ctx.admin.from("user_notifications").insert(
      chunk.map((studentId) => ({
        user_id: studentId,
        title: notifTitle,
        body: notifBody,
        category: "exam",
        url: "/exams",
      })),
    );
  }

  await sendInstitutePushToStudents(ctx.admin, targetStudentIds, {
    title: notifTitle,
    body: notifBody,
    url: "/exams",
    tag: `studyos-test-${broadcast.id}`,
  });

  revalidatePath("/institute/exams");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/students");
  revalidatePath("/exams");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: `Coaching test & ${cleanedChapters.length} syllabus chapters pushed to ${targetStudentIds.length} student(s)!`,
  };
}

export async function nudgeLowReadinessStudentsAction(
  broadcastId: string,
  options?: { targetStudentIds?: string[] },
): Promise<BroadcastActionResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const cleanId = broadcastId?.trim();
  if (!cleanId) {
    return { success: false, error: "Invalid test identifier." };
  }

  const { data: broadcast } = await ctx.admin
    .from("institute_broadcasts")
    .select("id, title, subject_name, exam_date")
    .eq("id", cleanId)
    .eq("institute_id", ctx.institute.id)
    .eq("type", "test")
    .maybeSingle();

  if (!broadcast) {
    return { success: false, error: "Coaching test broadcast not found." };
  }

  const [activeLinks, links, liveExams] = await Promise.all([
    fetchAllPaged<{ student_id: string }>((from, to) =>
      ctx.admin
        .from("institute_students")
        .select("student_id")
        .eq("institute_id", ctx.institute.id)
        .eq("status", "active")
        .range(from, to),
    ),
    fetchAllPaged<{
      student_id: string;
      linked_exam_id: string | null;
      readiness_percent: number | null;
    }>((from, to) =>
      ctx.admin
        .from("broadcast_student_links")
        .select("student_id, linked_exam_id, readiness_percent")
        .eq("broadcast_id", broadcast.id)
        .range(from, to),
    ),
    fetchAllPaged<{
      id: string;
      user_id: string;
      readiness_percent: number | null;
    }>((from, to) =>
      ctx.admin
        .from("exams")
        .select("id, user_id, readiness_percent")
        .eq("broadcast_id", broadcast.id)
        .range(from, to),
    ),
  ]);

  const activeSet = new Set(activeLinks.map((s) => String(s.student_id)));
  const optionalFilterSet =
    options?.targetStudentIds && options.targetStudentIds.length > 0
      ? new Set(
          options.targetStudentIds
            .map((id) => id?.trim())
            .filter((id): id is string => Boolean(id)),
        )
      : null;

  const examReadinessByExamId = new Map(
    liveExams.map((e) => [String(e.id), Number(e.readiness_percent)]),
  );

  const lowReadinessStudentIds = Array.from(
    new Set(
      links
        .filter((l) => {
          const sid = String(l.student_id);
          if (!activeSet.has(sid)) return false;
          if (optionalFilterSet && !optionalFilterSet.has(sid)) return false;
          return true;
        })
        .filter((l) => {
          const liveVal = l.linked_exam_id
            ? examReadinessByExamId.get(String(l.linked_exam_id))
            : undefined;
          const readiness = liveVal ?? Number(l.readiness_percent ?? 0);
          return readiness < 50;
        })
        .map((l) => String(l.student_id)),
    ),
  );

  if (lowReadinessStudentIds.length === 0) {
    return {
      success: true,
      message: optionalFilterSet
        ? "All students in this batch view are already at 50%+ readiness!"
        : "All students are already at 50%+ syllabus readiness!",
    };
  }

  const nudgeTitle = `Revision Nudge: ${broadcast.title}`;
  const nudgeBody = `${ctx.institute.name} • Your ${broadcast.subject_name || "subject"} test is on ${broadcast.exam_date || "the upcoming date"}. Complete remaining syllabus chapters in StudyOS Exams!`;

  for (let i = 0; i < lowReadinessStudentIds.length; i += 200) {
    const chunk = lowReadinessStudentIds.slice(i, i + 200);
    await ctx.admin.from("user_notifications").insert(
      chunk.map((studentId) => ({
        user_id: studentId,
        title: nudgeTitle,
        body: nudgeBody,
        category: "exam",
        url: "/exams",
      })),
    );
  }

  await sendInstitutePushToStudents(ctx.admin, lowReadinessStudentIds, {
    title: nudgeTitle,
    body: nudgeBody,
    url: "/exams",
    tag: `studyos-test-nudge-${broadcast.id}`,
  });

  return {
    success: true,
    message: `Revision nudge sent to ${lowReadinessStudentIds.length} student(s) below 50% readiness.`,
  };
}
