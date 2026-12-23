import type { User } from "@supabase/supabase-js";
import type {
  ActionResult,
  AppNotification,
  ConnectedInstituteSummary,
  InstitutePreview,
  StudentProfile,
  StudyExam,
  StudySessionItem,
  StudySubject,
  StudyTask,
  SubjectColor,
  SyllabusChapter,
  TaskPriority,
  TaskStatus,
  TimetablePeriod,
} from "@/types";
import { normalizeSubjectColor } from "@/theme/tokens";
import {
  DEFAULT_ACADEMIC_YEAR,
  EMAIL_REGEX,
  TIME_24H_REGEX,
} from "./constants";
import {
  generateUuidV4,
  getDateKeyInTimeZone,
  getMondayIndexFromDateKey,
  isValidDateKey,
  normalizeTimeToHHMM,
  resolveSafeTimeZone,
  timeToMinutes,
} from "./date-utils";
import {
  calculateChecklistReadiness,
  MAX_SYLLABUS_NOTES_LEN,
  parseExamSyllabus,
  serializeExamSyllabus,
} from "./exams-logic";
import { splitSessionAcrossMidnights } from "./sessions-logic";
import { supabase } from "./supabase";
import {
  isRecurringTask,
  sanitizeRepeatDays,
  validateAndBuildTaskPayload,
} from "./tasks-logic";

const PAGE_SIZE = 1000;

async function fetchAllUserRows<T>(
  table: string,
  columns: string,
  userId: string,
  orderBy: { column: string; ascending: boolean },
  maxPages = 20,
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; page < maxPages; page += 1) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq("user_id", userId)
      .order(orderBy.column, { ascending: orderBy.ascending })
      .range(from, to);

    if (error) {
      throw new Error(error.message);
    }
    if (!data || data.length === 0) break;
    rows.push(...(data as T[]));
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

/**
 * Checks strictly whether this account owns an institute or is flagged as
 * `role = 'institute'` in trusted metadata/database.
 * NOTE: Intentionally ignores user-editable `user_metadata.role` for privilege checks
 * (fixing the security finding from the StudyOS audit!).
 */
export async function checkIsInstituteAccount(user: User): Promise<boolean> {
  if (user.app_metadata?.role === "institute") return true;

  const [instRes, profileRes] = await Promise.all([
    supabase
      .from("institutes")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
  ]);

  if (instRes.data?.id) return true;
  if (profileRes.data?.role === "institute") return true;
  return false;
}

export async function fetchStudentProfile(user: User): Promise<StudentProfile> {
  const [profileRes, linksRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, class_name, school_name, stream_or_board, academic_year, bio, avatar_color, daily_goal_hours, default_focus_minutes, default_break_minutes, strict_lockdown_default, alarm_sound_enabled, exam_alert_days, default_period_minutes, timezone, role, student_sync_key, created_at",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("institute_students")
      .select(
        "id, institute_id, roll_no, joined_at, status, institutes(id, name, city)",
      )
      .eq("student_id", user.id)
      .eq("status", "active")
      .order("joined_at", { ascending: false }),
  ]);

  const row = profileRes.data as Record<string, unknown> | null;
  const rawLinks = (linksRes.data ?? []) as Array<Record<string, unknown>>;

  const connectedInstitutes: ConnectedInstituteSummary[] = rawLinks
    .map((l) => {
      const inst = l.institutes as
        | { id?: string; name?: string; city?: string | null }
        | Array<{ id?: string; name?: string; city?: string | null }>
        | null;
      const instObj = Array.isArray(inst) ? inst[0] : inst;
      if (!instObj?.name) return null;
      return {
        id: String(l.id),
        instituteId: String(l.institute_id),
        instituteName: instObj.name,
        city: instObj.city ?? null,
        rollNo: typeof l.roll_no === "string" ? l.roll_no : null,
        joinedAt: String(l.joined_at ?? ""),
      };
    })
    .filter((item): item is ConnectedInstituteSummary => item !== null);

  const metaName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "";
  const metaClass =
    typeof user.user_metadata?.class_name === "string"
      ? user.user_metadata.class_name.trim()
      : "";

  return {
    id: user.id,
    email: user.email ?? "",
    emailConfirmedAt: user.email_confirmed_at ?? null,
    fullName:
      typeof row?.full_name === "string" && row.full_name.trim()
        ? row.full_name.trim()
        : metaName || (user.email?.split("@")[0] ?? "Student"),
    className:
      typeof row?.class_name === "string" ? row.class_name : metaClass,
    schoolName: typeof row?.school_name === "string" ? row.school_name : "",
    streamOrBoard:
      typeof row?.stream_or_board === "string" ? row.stream_or_board : "",
    academicYear:
      typeof row?.academic_year === "string" && row.academic_year.trim()
        ? row.academic_year
        : DEFAULT_ACADEMIC_YEAR,
    bio: typeof row?.bio === "string" ? row.bio : "",
    avatarColor: normalizeSubjectColor(
      typeof row?.avatar_color === "string" ? row.avatar_color : null,
    ),
    dailyGoalHours:
      row?.daily_goal_hours !== undefined && row?.daily_goal_hours !== null
        ? Number(row.daily_goal_hours)
        : 5,
    defaultFocusMinutes: Number(row?.default_focus_minutes ?? 25) || 25,
    defaultBreakMinutes: Number(row?.default_break_minutes ?? 5) || 5,
    strictLockdownDefault:
      typeof row?.strict_lockdown_default === "boolean"
        ? row.strict_lockdown_default
        : true,
    alarmSoundEnabled:
      typeof row?.alarm_sound_enabled === "boolean"
        ? row.alarm_sound_enabled
        : true,
    examAlertDays: Number(row?.exam_alert_days ?? 7) || 7,
    defaultPeriodMinutes: Number(row?.default_period_minutes ?? 60) || 60,
    timezone: typeof row?.timezone === "string" ? row.timezone : null,
    role: row?.role === "institute" ? "institute" : "student",
    studentSyncKey:
      typeof row?.student_sync_key === "string" ? row.student_sync_key : null,
    connectedInstitutes,
    createdAt:
      typeof row?.created_at === "string" ? row.created_at : user.created_at,
  };
}

export async function syncUserTimeZone(userId: string, timeZone: string): Promise<void> {
  const safe = resolveSafeTimeZone(timeZone);
  await supabase.from("profiles").update({ timezone: safe }).eq("id", userId);
}

export async function fetchAllWorkspaceData(userId: string): Promise<{
  subjects: StudySubject[];
  timetable: TimetablePeriod[];
  tasks: StudyTask[];
  exams: StudyExam[];
  sessions: StudySessionItem[];
  notifications: AppNotification[];
}> {
  const [subRes, ttRes, tasksRes, examsRes, sessions, notifRes] =
    await Promise.all([
      supabase
        .from("subjects")
        .select("id, name, code, color, teacher, target_hours_per_week, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      supabase
        .from("timetable")
        .select(
          "id, subject_id, day_of_week, start_time, end_time, topic, room, batch_id, institute_batch_id",
        )
        .eq("user_id", userId)
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase
        .from("tasks")
        .select(
          "id, subject_id, title, description, due_date, priority, status, repeat_days, last_completed_date, broadcast_id, institute_name, created_at",
        )
        .eq("user_id", userId)
        .order("status", { ascending: false })
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("exams")
        .select(
          "id, subject_id, title, exam_date, start_time, room, syllabus_notes, readiness_percent, broadcast_id, institute_name, created_at",
        )
        .eq("user_id", userId)
        .order("exam_date", { ascending: true })
        .order("start_time", { ascending: true, nullsFirst: false }),
      fetchAllUserRows<Record<string, unknown>>(
        "study_sessions",
        "id, subject_id, duration_minutes, started_at, completed_at",
        userId,
        { column: "started_at", ascending: false },
      ),
      supabase
        .from("user_notifications")
        .select("id, title, body, category, url, dedupe_key, is_read, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

  if (subRes.error) throw new Error(subRes.error.message);
  if (ttRes.error) throw new Error(ttRes.error.message);
  if (tasksRes.error) throw new Error(tasksRes.error.message);
  if (examsRes.error) throw new Error(examsRes.error.message);
  if (notifRes.error) throw new Error(notifRes.error.message);

  const subjects: StudySubject[] = (subRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    code: r.code ?? "",
    color: normalizeSubjectColor(r.color),
    teacher: r.teacher ?? "",
    targetHoursPerWeek: Number(r.target_hours_per_week) || 6,
    completedHoursThisWeek: 0,
    createdAt: r.created_at,
  }));

  const timetable: TimetablePeriod[] = (ttRes.data ?? []).map((r) => ({
    id: r.id,
    subjectId: r.subject_id,
    dayOfWeek: Number(r.day_of_week),
    startTime: normalizeTimeToHHMM(r.start_time),
    endTime: normalizeTimeToHHMM(r.end_time),
    topic: r.topic ?? "",
    room: r.room ?? "",
    batchId: r.batch_id ?? null,
    instituteBatchId: r.institute_batch_id ?? null,
  }));

  const tasks: StudyTask[] = (tasksRes.data ?? []).map((r) => ({
    id: r.id,
    subjectId: r.subject_id ?? null,
    title: r.title,
    description: r.description ?? "",
    dueDate: r.due_date ?? null,
    priority:
      r.priority === "low" || r.priority === "high" ? r.priority : "medium",
    status: r.status === "completed" ? "completed" : "pending",
    repeatDays: sanitizeRepeatDays(r.repeat_days as number[] | null),
    lastCompletedDate: r.last_completed_date ?? null,
    broadcastId: r.broadcast_id ?? null,
    instituteName: r.institute_name ?? null,
    createdAt: r.created_at,
  }));

  const exams: StudyExam[] = (examsRes.data ?? []).map((r) => ({
    id: r.id,
    subjectId: r.subject_id ?? null,
    title: r.title,
    examDate: r.exam_date,
    startTime: normalizeTimeToHHMM(r.start_time),
    room: r.room ?? "",
    syllabusNotes: r.syllabus_notes ?? "",
    readinessPercent: Math.max(
      0,
      Math.min(100, Math.round(Number(r.readiness_percent ?? 0))),
    ),
    broadcastId: r.broadcast_id ?? null,
    instituteName: r.institute_name ?? null,
    createdAt: r.created_at,
  }));

  const mappedSessions: StudySessionItem[] = sessions.map((r) => ({
    id: String(r.id),
    subjectId: typeof r.subject_id === "string" ? r.subject_id : null,
    durationMinutes: Number(r.duration_minutes ?? 0),
    startedAt: String(r.started_at),
    completedAt: typeof r.completed_at === "string" ? r.completed_at : null,
  }));

  const notifications: AppNotification[] = (notifRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    category: r.category ?? "system",
    url: r.url ?? "/dashboard",
    dedupeKey: r.dedupe_key ?? null,
    isRead: Boolean(r.is_read),
    createdAt: r.created_at,
  }));

  return {
    subjects,
    timetable,
    tasks,
    exams,
    sessions: mappedSessions,
    notifications,
  };
}

/* =========================== SUBJECTS =========================== */

export async function createSubject(
  userId: string,
  input: {
    name: string;
    code?: string;
    teacher?: string;
    color: SubjectColor;
    targetHoursPerWeek: number;
  },
): Promise<ActionResult> {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    return { success: false, error: "Subject name must be 2–80 characters." };
  }
  const target = Math.round(Number(input.targetHoursPerWeek) * 10) / 10;
  if (!Number.isFinite(target) || target < 0.5 || target > 60) {
    return { success: false, error: "Weekly target must be 0.5–60 hours." };
  }

  const { data: existing, error: lookupErr } = await supabase
    .from("subjects")
    .select("id, name")
    .eq("user_id", userId);
  if (lookupErr) return { success: false, error: lookupErr.message };
  if (
    (existing ?? []).some(
      (s) => s.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    return { success: false, error: `"${name}" already exists.` };
  }

  const { error } = await supabase.from("subjects").insert({
    user_id: userId,
    name,
    code: input.code?.trim().slice(0, 20).toUpperCase() || null,
    teacher: input.teacher?.trim().slice(0, 80) || null,
    color: normalizeSubjectColor(input.color),
    target_hours_per_week: target,
  });

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateSubject(
  userId: string,
  subjectId: string,
  input: {
    name: string;
    code?: string;
    teacher?: string;
    color: SubjectColor;
    targetHoursPerWeek: number;
  },
): Promise<ActionResult> {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    return { success: false, error: "Subject name must be 2–80 characters." };
  }
  const target = Math.round(Number(input.targetHoursPerWeek) * 10) / 10;
  if (!Number.isFinite(target) || target < 0.5 || target > 60) {
    return { success: false, error: "Weekly target must be 0.5–60 hours." };
  }

  const { data: existing, error: lookupErr } = await supabase
    .from("subjects")
    .select("id, name")
    .eq("user_id", userId);
  if (lookupErr) return { success: false, error: lookupErr.message };
  if (
    (existing ?? []).some(
      (s) => s.id !== subjectId && s.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    return { success: false, error: `"${name}" already exists.` };
  }

  const { data, error } = await supabase
    .from("subjects")
    .update({
      name,
      code: input.code?.trim().slice(0, 20).toUpperCase() || null,
      teacher: input.teacher?.trim().slice(0, 80) || null,
      color: normalizeSubjectColor(input.color),
      target_hours_per_week: target,
    })
    .eq("id", subjectId)
    .eq("user_id", userId)
    .select("id");

  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0) {
    return { success: false, error: "Subject not found." };
  }
  return { success: true };
}

export async function deleteSubject(
  userId: string,
  subjectId: string,
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("subjects")
    .delete()
    .eq("id", subjectId)
    .eq("user_id", userId)
    .select("id");
  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0) {
    return { success: false, error: "Subject not found." };
  }
  return { success: true };
}

/* =========================== TASKS =========================== */

export async function createTask(
  userId: string,
  input: {
    title: string;
    description?: string;
    subjectId?: string | null;
    dueDate?: string | null;
    priority: TaskPriority;
    status?: TaskStatus;
    repeatDays?: number[] | null;
    todayKey: string;
  },
): Promise<ActionResult> {
  const res = validateAndBuildTaskPayload(input);
  if (!res.ok) return { success: false, error: res.error };

  const { error } = await supabase.from("tasks").insert({
    user_id: userId,
    ...res.payload,
  });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateTask(
  userId: string,
  taskId: string,
  input: {
    title: string;
    description?: string;
    subjectId?: string | null;
    dueDate?: string | null;
    priority: TaskPriority;
    status?: TaskStatus;
    repeatDays?: number[] | null;
    todayKey: string;
  },
): Promise<ActionResult> {
  const { data: current, error: fetchErr } = await supabase
    .from("tasks")
    .select("id, broadcast_id, last_completed_date")
    .eq("id", taskId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) return { success: false, error: fetchErr.message };
  if (!current) return { success: false, error: "Task not found." };
  if (current.broadcast_id) {
    return {
      success: false,
      error: "Coaching tasks cannot be edited. You can still mark them done.",
    };
  }

  const res = validateAndBuildTaskPayload({
    ...input,
    preserveLastCompletedDate: current.last_completed_date ?? null,
  });
  if (!res.ok) return { success: false, error: res.error };

  const { error } = await supabase
    .from("tasks")
    .update(res.payload)
    .eq("id", taskId)
    .eq("user_id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function toggleTaskStatus(
  userId: string,
  taskId: string,
  nextStatus: TaskStatus,
  todayKey: string,
): Promise<ActionResult> {
  const { data: row, error: fetchErr } = await supabase
    .from("tasks")
    .select("id, repeat_days")
    .eq("id", taskId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) return { success: false, error: fetchErr.message };
  if (!row) return { success: false, error: "Task not found." };

  const repeatDays = sanitizeRepeatDays(row.repeat_days as number[] | null);
  const updatePayload = isRecurringTask(repeatDays)
    ? (() => {
        const todayIdx = getMondayIndexFromDateKey(todayKey);
        if (nextStatus === "completed" && !repeatDays!.includes(todayIdx)) {
          return null;
        }
        return {
          status: "pending" as const,
          last_completed_date: nextStatus === "completed" ? todayKey : null,
        };
      })()
    : {
        status: nextStatus,
        last_completed_date: null,
      };

  if (!updatePayload) {
    return {
      success: false,
      error: "This routine is not scheduled for today.",
    };
  }

  const { error } = await supabase
    .from("tasks")
    .update(updatePayload)
    .eq("id", taskId)
    .eq("user_id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function deleteTask(
  userId: string,
  taskId: string,
): Promise<ActionResult> {
  const { data: row, error: fetchErr } = await supabase
    .from("tasks")
    .select("id, broadcast_id")
    .eq("id", taskId)
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchErr) return { success: false, error: fetchErr.message };
  if (!row) return { success: false, error: "Task not found." };
  if (row.broadcast_id) {
    return {
      success: false,
      error: "Coaching tasks cannot be deleted by students.",
    };
  }
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

/* =========================== TIMETABLE =========================== */

async function checkTimetableOverlap(params: {
  userId: string;
  days: number[];
  startTime: string;
  endTime: string;
  excludeIds?: string[];
}): Promise<string | null> {
  const { data, error } = await supabase
    .from("timetable")
    .select("id, day_of_week, start_time, end_time")
    .eq("user_id", params.userId)
    .in("day_of_week", params.days);

  if (error) {
    return "Unable to verify timetable conflicts. Please try again.";
  }

  const excludeSet = new Set(params.excludeIds ?? []);
  const newStart = timeToMinutes(params.startTime);
  const newEnd = timeToMinutes(params.endTime);
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  for (const row of data ?? []) {
    if (excludeSet.has(row.id)) continue;
    const s = timeToMinutes(normalizeTimeToHHMM(row.start_time));
    const e = timeToMinutes(normalizeTimeToHHMM(row.end_time));
    if (s < newEnd && e > newStart) {
      return `Time overlaps an existing class on ${dayNames[row.day_of_week]} (${normalizeTimeToHHMM(row.start_time)}–${normalizeTimeToHHMM(row.end_time)}).`;
    }
  }
  return null;
}

export async function createTimetablePeriods(
  userId: string,
  input: {
    subjectId: string;
    daysOfWeek: number[];
    startTime: string;
    endTime: string;
    topic?: string;
    room?: string;
  },
): Promise<ActionResult> {
  const days = sanitizeRepeatDays(input.daysOfWeek);
  if (!days || days.length === 0) {
    return { success: false, error: "Select at least one day of the week." };
  }
  if (!input.subjectId) {
    return { success: false, error: "Please select a subject." };
  }
  if (!TIME_24H_REGEX.test(input.startTime) || !TIME_24H_REGEX.test(input.endTime)) {
    return { success: false, error: "Use valid 24-hour times (HH:MM)." };
  }
  if (timeToMinutes(input.endTime) <= timeToMinutes(input.startTime)) {
    return { success: false, error: "End time must be after start time." };
  }

  const conflict = await checkTimetableOverlap({
    userId,
    days,
    startTime: input.startTime,
    endTime: input.endTime,
  });
  if (conflict) return { success: false, error: conflict };

  const batchId = days.length > 1 ? generateUuidV4() : null;
  const rows = days.map((day) => ({
    user_id: userId,
    subject_id: input.subjectId,
    day_of_week: day,
    start_time: input.startTime,
    end_time: input.endTime,
    topic: input.topic?.trim().slice(0, 120) || null,
    room: input.room?.trim().slice(0, 40) || null,
    batch_id: batchId,
  }));

  const { error } = await supabase.from("timetable").insert(rows);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateTimetablePeriods(
  userId: string,
  params: {
    periodId: string;
    batchId: string | null;
    applyToBatch: boolean;
    subjectId: string;
    daysOfWeek: number[];
    startTime: string;
    endTime: string;
    topic?: string;
    room?: string;
  },
): Promise<ActionResult> {
  const days = sanitizeRepeatDays(params.daysOfWeek);
  if (!days || days.length === 0) {
    return { success: false, error: "Select at least one day." };
  }
  if (!TIME_24H_REGEX.test(params.startTime) || !TIME_24H_REGEX.test(params.endTime)) {
    return { success: false, error: "Use valid 24-hour times (HH:MM)." };
  }
  if (timeToMinutes(params.endTime) <= timeToMinutes(params.startTime)) {
    return { success: false, error: "End time must be after start time." };
  }

  // Load affected rows & protect institute-synced slots
  const targetQuery =
    params.applyToBatch && params.batchId
      ? supabase
          .from("timetable")
          .select("id, day_of_week, institute_batch_id")
          .eq("user_id", userId)
          .eq("batch_id", params.batchId)
      : supabase
          .from("timetable")
          .select("id, day_of_week, institute_batch_id")
          .eq("user_id", userId)
          .eq("id", params.periodId);

  const { data: existingRows, error: fetchErr } = await targetQuery;
  if (fetchErr) return { success: false, error: fetchErr.message };
  if (!existingRows || existingRows.length === 0) {
    return { success: false, error: "Timetable class not found." };
  }
  if (existingRows.some((r) => Boolean(r.institute_batch_id))) {
    return {
      success: false,
      error: "Coaching-synced classes are read-only.",
    };
  }

  const excludeIds = existingRows.map((r) => r.id);
  const conflict = await checkTimetableOverlap({
    userId,
    days,
    startTime: params.startTime,
    endTime: params.endTime,
    excludeIds,
  });
  if (conflict) return { success: false, error: conflict };

  const newBatchId =
    days.length > 1 ? params.batchId ?? generateUuidV4() : null;
  const payloadBase = {
    subject_id: params.subjectId,
    start_time: params.startTime,
    end_time: params.endTime,
    topic: params.topic?.trim().slice(0, 120) || null,
    room: params.room?.trim().slice(0, 40) || null,
    batch_id: newBatchId,
  };

  // Single-row update when staying single day
  if (existingRows.length === 1 && days.length === 1) {
    const { error } = await supabase
      .from("timetable")
      .update({ ...payloadBase, day_of_week: days[0] })
      .eq("id", existingRows[0].id)
      .eq("user_id", userId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  }

  // Batch sync: update kept days, insert added days, delete removed days last
  const byDay = new Map(existingRows.map((r) => [r.day_of_week, r.id]));
  const keptIds: string[] = [];
  const toInsert: Array<Record<string, unknown>> = [];

  for (const d of days) {
    const matchId = byDay.get(d);
    if (matchId) {
      keptIds.push(matchId);
      const { error } = await supabase
        .from("timetable")
        .update({ ...payloadBase, day_of_week: d })
        .eq("id", matchId)
        .eq("user_id", userId);
      if (error) return { success: false, error: error.message };
    } else {
      toInsert.push({ user_id: userId, ...payloadBase, day_of_week: d });
    }
  }

  if (toInsert.length > 0) {
    const { error } = await supabase.from("timetable").insert(toInsert);
    if (error) return { success: false, error: error.message };
  }

  const toDeleteIds = existingRows
    .map((r) => r.id)
    .filter((id) => !keptIds.includes(id));
  if (toDeleteIds.length > 0) {
    const { error } = await supabase
      .from("timetable")
      .delete()
      .eq("user_id", userId)
      .in("id", toDeleteIds);
    if (error) return { success: false, error: error.message };
  }

  return { success: true };
}

export async function deleteTimetablePeriods(
  userId: string,
  ids: string[],
): Promise<ActionResult> {
  if (ids.length === 0) return { success: false, error: "Nothing to delete." };
  const { data: rows, error: fetchErr } = await supabase
    .from("timetable")
    .select("id, institute_batch_id")
    .eq("user_id", userId)
    .in("id", ids);
  if (fetchErr) return { success: false, error: fetchErr.message };
  if (!rows || rows.length === 0) {
    return { success: false, error: "Class not found." };
  }
  if (rows.some((r) => Boolean(r.institute_batch_id))) {
    return { success: false, error: "Coaching-synced classes are read-only." };
  }

  const { error } = await supabase
    .from("timetable")
    .delete()
    .eq("user_id", userId)
    .in("id", ids);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

/* =========================== EXAMS =========================== */

export async function createExam(
  userId: string,
  input: {
    title: string;
    subjectId?: string | null;
    examDate: string;
    startTime?: string;
    room?: string;
    syllabusNotes?: string;
    readinessPercent: number;
  },
): Promise<ActionResult> {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 140) {
    return { success: false, error: "Exam title must be 2–140 characters." };
  }
  if (!isValidDateKey(input.examDate)) {
    return { success: false, error: "Please select a valid exam date." };
  }
  const cleanTime = input.startTime?.trim() || "";
  if (cleanTime && !TIME_24H_REGEX.test(cleanTime)) {
    return { success: false, error: "Start time must be in HH:MM format." };
  }
  const notes = (input.syllabusNotes ?? "").trim();
  if (notes.length > MAX_SYLLABUS_NOTES_LEN) {
    return { success: false, error: "Syllabus notes cannot exceed 4,000 chars." };
  }

  const { error } = await supabase.from("exams").insert({
    user_id: userId,
    subject_id: input.subjectId || null,
    title,
    exam_date: input.examDate,
    start_time: cleanTime || null,
    room: input.room?.trim().slice(0, 60) || null,
    syllabus_notes: notes || null,
    readiness_percent: Math.max(0, Math.min(100, Math.round(input.readinessPercent))),
  });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateExam(
  userId: string,
  examId: string,
  input: {
    title: string;
    subjectId?: string | null;
    examDate: string;
    startTime?: string;
    room?: string;
    syllabusNotes?: string;
    readinessPercent: number;
  },
): Promise<ActionResult> {
  const { data: current, error: fetchErr } = await supabase
    .from("exams")
    .select("id, broadcast_id, syllabus_notes")
    .eq("id", examId)
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchErr) return { success: false, error: fetchErr.message };
  if (!current) return { success: false, error: "Exam not found." };
  if (current.broadcast_id) {
    return {
      success: false,
      error: "Coaching tests cannot be edited. Use Syllabus Checklist to track prep.",
    };
  }

  const title = input.title.trim();
  if (title.length < 2 || title.length > 140) {
    return { success: false, error: "Exam title must be 2–140 characters." };
  }
  if (!isValidDateKey(input.examDate)) {
    return { success: false, error: "Please select a valid exam date." };
  }
  const cleanTime = input.startTime?.trim() || "";
  if (cleanTime && !TIME_24H_REGEX.test(cleanTime)) {
    return { success: false, error: "Start time must be in HH:MM format." };
  }

  // Preserve existing structured chapters JSON when editing notes/metadata!
  const existingParsed = parseExamSyllabus(current.syllabus_notes);
  const serializedRes = serializeExamSyllabus(
    input.syllabusNotes ?? "",
    existingParsed.chapters,
  );
  if (!serializedRes.ok) {
    return { success: false, error: serializedRes.error };
  }

  const readiness =
    serializedRes.readiness !== null
      ? serializedRes.readiness
      : Math.max(0, Math.min(100, Math.round(input.readinessPercent)));

  const { error } = await supabase
    .from("exams")
    .update({
      subject_id: input.subjectId || null,
      title,
      exam_date: input.examDate,
      start_time: cleanTime || null,
      room: input.room?.trim().slice(0, 60) || null,
      syllabus_notes: serializedRes.serialized,
      readiness_percent: readiness,
    })
    .eq("id", examId)
    .eq("user_id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateExamReadiness(
  userId: string,
  examId: string,
  readinessPercent: number,
): Promise<ActionResult> {
  const { data: current, error: fetchErr } = await supabase
    .from("exams")
    .select("id, syllabus_notes")
    .eq("id", examId)
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchErr) return { success: false, error: fetchErr.message };
  if (!current) return { success: false, error: "Exam not found." };

  const parsed = parseExamSyllabus(current.syllabus_notes);
  if (parsed.chapters.length > 0) {
    return {
      success: false,
      error: "Readiness is synced to your syllabus chapters checklist.",
    };
  }

  const { error } = await supabase
    .from("exams")
    .update({
      readiness_percent: Math.max(0, Math.min(100, Math.round(readinessPercent))),
    })
    .eq("id", examId)
    .eq("user_id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateExamSyllabusChecklist(
  userId: string,
  examId: string,
  payload: { notes: string; chapters: SyllabusChapter[]; fallbackReadiness?: number },
): Promise<ActionResult<{ readinessPercent: number; syllabusNotes: string | null }>> {
  const serializedRes = serializeExamSyllabus(payload.notes, payload.chapters);
  if (!serializedRes.ok) return { success: false, error: serializedRes.error };

  const readinessPercent =
    serializedRes.readiness !== null
      ? serializedRes.readiness
      : calculateChecklistReadiness([], payload.fallbackReadiness ?? 0);

  const { data, error } = await supabase
    .from("exams")
    .update({
      syllabus_notes: serializedRes.serialized,
      readiness_percent: readinessPercent,
    })
    .eq("id", examId)
    .eq("user_id", userId)
    .select("id");

  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0) {
    return { success: false, error: "Exam not found." };
  }
  return {
    success: true,
    data: {
      readinessPercent,
      syllabusNotes: serializedRes.serialized,
    },
  };
}

export async function deleteExam(
  userId: string,
  examId: string,
): Promise<ActionResult> {
  const { data: current, error: fetchErr } = await supabase
    .from("exams")
    .select("id, broadcast_id")
    .eq("id", examId)
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchErr) return { success: false, error: fetchErr.message };
  if (!current) return { success: false, error: "Exam not found." };
  if (current.broadcast_id) {
    return {
      success: false,
      error: "Coaching tests cannot be deleted by students.",
    };
  }
  const { error } = await supabase
    .from("exams")
    .delete()
    .eq("id", examId)
    .eq("user_id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

/* =========================== STUDY SESSIONS =========================== */

export async function logStudySession(
  userId: string,
  input: {
    subjectId: string | null;
    durationMinutes: number;
    startedAtIso?: string;
    source?: "timer" | "manual";
    timeZone: string;
  },
): Promise<ActionResult> {
  const duration = Math.round(Number(input.durationMinutes));
  if (!Number.isFinite(duration) || duration < 1 || duration > 600) {
    return {
      success: false,
      error: "Session duration must be between 1 and 600 minutes.",
    };
  }

  const parsedStart = input.startedAtIso ? new Date(input.startedAtIso) : null;
  const startMs =
    parsedStart && !Number.isNaN(parsedStart.getTime())
      ? parsedStart.getTime()
      : input.source === "manual"
        ? Date.now() - duration * 60_000
        : Date.now();

  const safeTz = resolveSafeTimeZone(input.timeZone);
  const chunks = splitSessionAcrossMidnights(startMs, duration, safeTz);

  const rows = chunks.map((chunk) => {
    const chunkStart = new Date(chunk.started_at);
    const chunkEnd = new Date(
      chunkStart.getTime() + chunk.duration_minutes * 60_000,
    );
    return {
      user_id: userId,
      subject_id: input.subjectId || null,
      duration_minutes: chunk.duration_minutes,
      started_at: chunk.started_at,
      completed_at: chunkEnd.toISOString(),
    };
  });

  const { error } = await supabase.from("study_sessions").insert(rows);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function deleteStudySession(
  userId: string,
  sessionId: string,
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("study_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("user_id", userId)
    .select("id");
  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0) {
    return { success: false, error: "Session not found." };
  }
  return { success: true };
}

/* =========================== NOTIFICATIONS =========================== */

export async function markNotificationRead(
  userId: string,
  notificationId: string,
): Promise<ActionResult> {
  const { error } = await supabase
    .from("user_notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function markAllNotificationsRead(
  userId: string,
): Promise<ActionResult> {
  const { error } = await supabase
    .from("user_notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

/* =========================== PROFILE & SETTINGS =========================== */

export async function updateProfileIdentity(
  userId: string,
  input: {
    fullName: string;
    className: string;
    schoolName: string;
    streamOrBoard: string;
    academicYear: string;
    bio: string;
    avatarColor: SubjectColor;
  },
): Promise<ActionResult> {
  const fullName = input.fullName.trim();
  if (fullName.length < 2 || fullName.length > 80) {
    return { success: false, error: "Full name must be 2–80 characters." };
  }

  const payload = {
    full_name: fullName,
    class_name: input.className.trim().slice(0, 40) || null,
    school_name: input.schoolName.trim().slice(0, 100) || null,
    stream_or_board: input.streamOrBoard.trim().slice(0, 80) || null,
    academic_year:
      input.academicYear.trim().slice(0, 25) || DEFAULT_ACADEMIC_YEAR,
    bio: input.bio.trim().slice(0, 300) || null,
    avatar_color: normalizeSubjectColor(input.avatarColor),
  };

  const { data: updated, error: updateErr } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select("id");

  if (updateErr) return { success: false, error: updateErr.message };

  if (!updated || updated.length === 0) {
    const { error: insertErr } = await supabase
      .from("profiles")
      .upsert({ id: userId, ...payload }, { onConflict: "id" });
    if (insertErr) return { success: false, error: insertErr.message };
  }

  await supabase.auth
    .updateUser({
      data: {
        full_name: fullName,
        class_name: payload.class_name,
      },
    })
    .catch(() => undefined);

  return { success: true };
}

export async function updateStudyPreferences(
  userId: string,
  input: {
    dailyGoalHours: number;
    defaultFocusMinutes: number;
    defaultBreakMinutes: number;
    strictLockdownDefault: boolean;
    alarmSoundEnabled: boolean;
  },
): Promise<ActionResult> {
  const goal = Math.round(Number(input.dailyGoalHours) * 2) / 2;
  if (!Number.isFinite(goal) || goal < 0.5 || goal > 16) {
    return { success: false, error: "Daily goal must be 0.5–16 hours." };
  }
  const focus = Math.round(Number(input.defaultFocusMinutes));
  if (!Number.isFinite(focus) || focus < 5 || focus > 180) {
    return { success: false, error: "Default focus must be 5–180 minutes." };
  }
  const brk = Math.round(Number(input.defaultBreakMinutes));
  if (!Number.isFinite(brk) || brk < 1 || brk > 60) {
    return { success: false, error: "Default break must be 1–60 minutes." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      daily_goal_hours: goal,
      default_focus_minutes: focus,
      default_break_minutes: brk,
      strict_lockdown_default: Boolean(input.strictLockdownDefault),
      alarm_sound_enabled: Boolean(input.alarmSoundEnabled),
    })
    .eq("id", userId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateScheduleAlerts(
  userId: string,
  input: {
    examAlertDays: number;
    defaultPeriodMinutes: number;
  },
): Promise<ActionResult> {
  const days = Math.round(Number(input.examAlertDays));
  const period = Math.round(Number(input.defaultPeriodMinutes));
  if (!Number.isFinite(days) || days < 1 || days > 30) {
    return { success: false, error: "Exam alert lead time must be 1–30 days." };
  }
  if (!Number.isFinite(period) || period < 15 || period > 240) {
    return { success: false, error: "Default period must be 15–240 minutes." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      exam_alert_days: days,
      default_period_minutes: period,
    })
    .eq("id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateStudentEmail(newEmail: string): Promise<ActionResult> {
  const clean = newEmail.trim().toLowerCase();
  if (!EMAIL_REGEX.test(clean)) {
    return { success: false, error: "Please enter a valid email address." };
  }
  const { error } = await supabase.auth.updateUser({ email: clean });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateStudentPassword(
  newPassword: string,
  confirmPassword: string,
): Promise<ActionResult> {
  if (newPassword.length < 8) {
    return {
      success: false,
      error: "Password must be at least 8 characters long.",
    };
  }
  if (newPassword !== confirmPassword) {
    return { success: false, error: "Passwords do not match." };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function clearCompletedPersonalTasks(
  userId: string,
): Promise<ActionResult> {
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("user_id", userId)
    .eq("status", "completed")
    .is("broadcast_id", null);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function resetAllFocusLogs(userId: string): Promise<ActionResult> {
  const { error } = await supabase
    .from("study_sessions")
    .delete()
    .eq("user_id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function buildStudentBackupJson(userId: string): Promise<ActionResult<string>> {
  try {
    const [profileRes, subjects, timetable, tasks, exams, sessions] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        fetchAllUserRows("subjects", "*", userId, { column: "created_at", ascending: true }),
        fetchAllUserRows("timetable", "*", userId, { column: "day_of_week", ascending: true }),
        fetchAllUserRows("tasks", "*", userId, { column: "created_at", ascending: false }),
        fetchAllUserRows("exams", "*", userId, { column: "exam_date", ascending: true }),
        fetchAllUserRows("study_sessions", "*", userId, { column: "started_at", ascending: false }, 50),
      ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      app: "StudyOS Android Student",
      profile: profileRes.data ?? null,
      subjects,
      timetable,
      tasks,
      exams,
      study_sessions: sessions,
    };

    return { success: true, data: JSON.stringify(payload, null, 2) };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to export backup.",
    };
  }
}

/* =========================== COACHING SYNC =========================== */

export async function rotateStudentSyncKey(
  userId: string,
): Promise<ActionResult<string>> {
  const { data: codeData, error: rpcErr } = await supabase.rpc(
    "generate_studyos_code",
    { p_prefix: "SOS", p_len: 7 },
  );

  let nextKey = typeof codeData === "string" ? codeData.trim().toUpperCase() : "";
  if (rpcErr || !nextKey) {
    return {
      success: false,
      error: "Unable to generate a new Sync Key right now. Please try again.",
    };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ student_sync_key: nextKey })
    .eq("id", userId);
  if (error) return { success: false, error: error.message };
  return { success: true, data: nextKey };
}

export async function previewInstituteByCode(
  code: string,
): Promise<ActionResult<InstitutePreview>> {
  const cleanCode = code.trim().toUpperCase();
  if (cleanCode.length < 4) {
    return { success: false, error: "Enter a valid invite code (e.g. INST-XXXXXX)." };
  }

  const { data, error } = await supabase.rpc("preview_institute_by_join_code", {
    p_code: cleanCode,
  });

  if (error) {
    return {
      success: false,
      error:
        error.message.includes("Could not find the function") ||
        error.code === "PGRST202"
          ? "Invite code lookup needs migration 005_mobile_student_rpcs.sql on Supabase, or use your SOS Sync Key with your teacher."
          : error.message,
    };
  }

  const payload = data as Record<string, unknown> | null;
  if (!payload || !payload.found || !payload.institute) {
    return {
      success: false,
      error:
        typeof payload?.error === "string"
          ? payload.error
          : "No institute found for this code.",
    };
  }

  const inst = payload.institute as Record<string, unknown>;
  const batches = Array.isArray(payload.batches)
    ? (payload.batches as Array<Record<string, unknown>>)
    : [];

  return {
    success: true,
    data: {
      id: String(inst.id),
      name: String(inst.name),
      joinCode: String(inst.join_code),
      coachingType: String(inst.coaching_type ?? "Coaching Institute"),
      city: typeof inst.city === "string" ? inst.city : null,
      subjects: Array.isArray(inst.subjects)
        ? inst.subjects.map((s) => String(s))
        : [],
      linkStatus:
        payload.link_status === "active" ||
        payload.link_status === "pending" ||
        payload.link_status === "removed"
          ? payload.link_status
          : null,
      batches: batches.map((b) => ({
        id: String(b.id),
        name: String(b.name),
        subjectName: String(b.subject_name),
        color: normalizeSubjectColor(
          typeof b.color === "string" ? b.color : null,
        ),
        repeatDays: Array.isArray(b.repeat_days)
          ? b.repeat_days.map((d) => Number(d))
          : [],
        startTime: normalizeTimeToHHMM(String(b.start_time ?? "")),
        endTime: normalizeTimeToHHMM(String(b.end_time ?? "")),
        room: typeof b.room === "string" ? b.room : null,
      })),
    },
  };
}

export async function joinInstituteByCode(params: {
  code: string;
  batchId?: string | null;
  rollNo?: string | null;
}): Promise<ActionResult<{ instituteName: string }>> {
  const cleanCode = params.code.trim().toUpperCase();
  if (cleanCode.length < 4) {
    return { success: false, error: "Invalid invite code." };
  }

  const { data, error } = await supabase.rpc("join_institute_by_code", {
    p_code: cleanCode,
    p_batch_id: params.batchId || null,
    p_roll_no: params.rollNo?.trim() || null,
  });

  if (error) {
    return {
      success: false,
      error:
        error.message.includes("Could not find the function") ||
        error.code === "PGRST202"
          ? "Direct invite joining needs migration 005_mobile_student_rpcs.sql, or share your SOS Sync Key with your teacher."
          : error.message,
    };
  }

  const payload = data as Record<string, unknown> | null;
  if (!payload?.success) {
    return {
      success: false,
      error:
        typeof payload?.error === "string"
          ? payload.error
          : "Unable to join institute.",
    };
  }

  return {
    success: true,
    data: { instituteName: String(payload.institute_name ?? "Institute") },
  };
}

export async function disconnectInstitute(
  userId: string,
  linkId: string,
  instituteId: string,
): Promise<ActionResult> {
  // Prefer atomic RPC when migration 005 is applied
  const { data: rpcData, error: rpcErr } = await supabase.rpc(
    "disconnect_student_from_institute",
    { p_link_id: linkId },
  );

  if (!rpcErr && (rpcData as { success?: boolean } | null)?.success) {
    return { success: true };
  }

  // Graceful RLS fallback: remove own synced timetable slots & mark link removed
  const { data: batches } = await supabase
    .from("institute_batches")
    .select("id")
    .eq("institute_id", instituteId);

  const batchIds = (batches ?? []).map((b) => b.id);
  if (batchIds.length > 0) {
    await supabase
      .from("timetable")
      .delete()
      .eq("user_id", userId)
      .in("institute_batch_id", batchIds);
  }

  const { error } = await supabase
    .from("institute_students")
    .update({ status: "removed" })
    .eq("id", linkId)
    .eq("student_id", userId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export function getTodayKeyForProfile(timeZone?: string | null): string {
  return getDateKeyInTimeZone(new Date(), timeZone);
}
