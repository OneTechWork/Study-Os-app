import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getInstituteRequestTimeZone } from "@/lib/timezone-server";
import {
  addDaysToDateKey,
  getDateKeyInTimeZone,
  getDayAndMonthLabels,
  getDaysDifferenceFromKeys,
  getStartOfDayUTCISO,
  getZonedDateParts,
} from "@/lib/date-utils";
import {
  fetchAllPaged,
  fetchByIdChunks,
  normalizeSubjectColor,
  parseExamSyllabusPayload,
  sanitizeDaysArray,
} from "@/lib/institute/sync-helpers";
import type { SubjectColor } from "@/types";

export type StudentCohortId =
  | "champion"
  | "steady"
  | "homework_only"
  | "at_risk";

export type IstStudySlotKey = "morning" | "afternoon" | "evening" | "night";

export interface CommandBatchItem {
  id: string;
  name: string;
  subjectName: string;
  color: SubjectColor;
  repeatDays: number[];
  startTime: string;
  endTime: string;
  room: string | null;
  enrolledStudentIds: string[];
}

export interface CommandStudentTelemetry {
  studentId: string;
  fullName: string;
  rollNo: string | null;
  className: string | null;
  avatarColor: SubjectColor;
  batchIds: string[];
  focusMinutesTodayIst: number;
  focusMinutes7d: number;
  focusMinutesPrev7d: number;
  focusMinutes30d: number;
  currentStreakDays: number;
  homeworkDoneCount: number;
  homeworkPendingCount: number;
  homeworkOverdueCount: number;
  avgTestReadiness: number;
  testCount: number;
  pushEnabled: boolean;
  cohort: StudentCohortId;
}

export interface DailyComboSeriesItem {
  dateKey: string;
  shortLabel: string; // e.g. "12 Dec"
  focusMinutesByStudent: Record<string, number>;
  tasksCompletedByStudent: Record<string, number>;
}

export interface SubjectBreakdownAttribution {
  normalizedKey: string;
  subjectName: string;
  color: SubjectColor;
  minutesByStudent: Record<string, number>;
}

export interface TimeSlotBreakdownAttribution {
  slotKey: IstStudySlotKey;
  label: string;
  shortLabel: string;
  color: SubjectColor;
  minutesByStudent: Record<string, number>;
}

export interface RhythmCellData {
  dayIndex: number; // 0 = Mon .. 6 = Sun
  slotKey: IstStudySlotKey;
  minutesByStudent: Record<string, number>;
}

export interface CommandHomeworkLinkAttribution {
  broadcastId: string;
  type: "homework" | "routine";
  studentId: string;
  status: "completed" | "pending" | "overdue";
}

export interface CommandTestChapterMeta {
  id: string;
  title: string;
}

export interface CommandTestItem {
  id: string;
  title: string;
  subjectName: string;
  examDate: string | null;
  daysLeft: number | null;
  isUpcomingOrToday: boolean;
  readinessByStudent: Record<string, number>;
  chapters: CommandTestChapterMeta[];
  chapterDoneByStudent: Record<string, string[]>;
}

export interface CommandRecentBroadcastItem {
  id: string;
  type: "homework" | "routine" | "test";
  title: string;
  subjectName: string;
  batchId: string | null;
  dueDate: string | null;
  examDate: string | null;
  completedCount: number;
  pendingCount: number;
  lowReadinessCount: number;
  totalCount: number;
  avgReadiness: number | null;
  isScheduledToday: boolean;
  targetedStudentIds: string[];
  pendingStudentIds: string[];
  completedStudentIds: string[];
  readinessByStudent: Record<string, number>;
}

export interface CommandActivityEvent {
  id: string;
  kind: "joined" | "homework_completed" | "focus_session";
  studentId: string;
  studentName: string;
  rollNo: string | null;
  description: string;
  timestampIso: string;
}

export interface CommandUpcomingTestAlert {
  id: string;
  title: string;
  subjectName: string;
  examDate: string;
  daysUntil: number;
  avgReadiness: number;
  targetCount: number;
  lowReadinessCount: number;
  weakestChapter: {
    title: string;
    completionPercent: number;
    pendingCount: number;
  } | null;
}

export interface InstituteCommandCenterData {
  institute: {
    id: string;
    name: string;
    joinCode: string;
    coachingType: string;
    city: string | null;
  };
  teacherName: string;
  generatedAtIso: string;
  istMeta: {
    todayKey: string;
    todayMondayIdx: number; // 0 = Mon .. 6 = Sun
    nowIstMinutes: number;
  };
  batches: CommandBatchItem[];
  students: CommandStudentTelemetry[];
  dailySeries30d: DailyComboSeriesItem[];
  subjectBreakdowns30d: SubjectBreakdownAttribution[];
  timeSlotBreakdowns30d: TimeSlotBreakdownAttribution[];
  weeklyRhythmMatrix: RhythmCellData[];
  homeworkLinks: CommandHomeworkLinkAttribution[];
  testItems: CommandTestItem[];
  upcomingTestAlert: CommandUpcomingTestAlert | null;
  recentBroadcasts: CommandRecentBroadcastItem[];
  activityEvents: CommandActivityEvent[];
  recentActivity: CommandActivityEvent[];
}

function toTitleCase(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (word.length <= 2 && word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function resolveIstStudySlot(hour: number): IstStudySlotKey {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

function formatDayMonthReverse(dateKey: string): string {
  const { fullDateLabel } = getDayAndMonthLabels(dateKey);
  const parts = fullDateLabel.split(" ");
  if (parts.length === 2) {
    return `${parts[1]} ${parts[0]}`;
  }
  return fullDateLabel;
}

function formatMinsCompact(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function normalizeChapterMeta(raw: unknown): CommandTestChapterMeta[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      if (typeof item === "string") {
        const t = item.trim();
        return t ? { id: `ch-${idx}`, title: t } : null;
      }
      if (item && typeof item === "object") {
        const obj = item as { id?: unknown; title?: unknown };
        const t = String(obj.title ?? "").trim();
        if (!t) return null;
        return {
          id: typeof obj.id === "string" && obj.id ? obj.id : `ch-${idx}`,
          title: t,
        };
      }
      return null;
    })
    .filter((x): x is CommandTestChapterMeta => x !== null);
}

export async function getInstituteCommandCenterData(): Promise<InstituteCommandCenterData | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const admin = createAdminClient();
  let { data: instRow } = await admin
    .from("institutes")
    .select("id, owner_id, name, join_code, coaching_type, city, subjects")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!instRow) {
    const { data: codeData } = await admin.rpc("generate_studyos_code", {
      p_prefix: "INST",
      p_len: 6,
    });
    const fallbackName =
      typeof user.user_metadata?.institute_name === "string" &&
      user.user_metadata.institute_name.trim()
        ? user.user_metadata.institute_name.trim()
        : "My Coaching Institute";

    const { data: createdInst } = await admin
      .from("institutes")
      .insert({
        owner_id: user.id,
        name: fallbackName,
        join_code:
          typeof codeData === "string"
            ? codeData
            : `INST-${Date.now().toString(36).toUpperCase().slice(-6)}`,
        city:
          typeof user.user_metadata?.city === "string"
            ? user.user_metadata.city
            : null,
      })
      .select("id, owner_id, name, join_code, coaching_type, city, subjects")
      .single();

    instRow = createdInst;
  }

  if (!instRow) return null;

  const now = new Date();
  const generatedAtIso = now.toISOString();

  const [teacherProfRes, batchRows, activeLinks, broadcastRows] =
    await Promise.all([
      admin
        .from("profiles")
        .select("full_name, timezone")
        .eq("id", user.id)
        .maybeSingle(),
      fetchAllPaged((from, to) =>
        admin
          .from("institute_batches")
          .select(
            "id, name, subject_name, color, repeat_days, start_time, end_time, room",
          )
          .eq("institute_id", instRow.id)
          .order("start_time", { ascending: true })
          .range(from, to),
      ),
      fetchAllPaged((from, to) =>
        admin
          .from("institute_students")
          .select("student_id, roll_no, connected_via, joined_at")
          .eq("institute_id", instRow.id)
          .eq("status", "active")
          .order("joined_at", { ascending: false })
          .range(from, to),
      ),
      fetchAllPaged((from, to) =>
        admin
          .from("institute_broadcasts")
          .select(
            "id, batch_id, type, title, subject_name, priority, due_date, exam_date, repeat_days, syllabus_chapters, created_at",
          )
          .eq("institute_id", instRow.id)
          .in("type", ["homework", "routine", "test"])
          .order("created_at", { ascending: false })
          .range(from, to),
      ),
    ]);

  const effectiveTz = await getInstituteRequestTimeZone(
    teacherProfRes.data?.timezone,
  );
  const istParts = getZonedDateParts(now, effectiveTz);
  const todayKey = istParts.dateKey;
  const todayMondayIdx = istParts.mondayIndex;
  const nowIstMinutes = istParts.hour * 60 + istParts.minute;

  const start30Key = addDaysToDateKey(todayKey, -29);
  const cutoff7Key = addDaysToDateKey(todayKey, -6);
  const prev7StartKey = addDaysToDateKey(todayKey, -13);
  const prev7EndKey = addDaysToDateKey(todayKey, -7);
  const start30UtcIso = getStartOfDayUTCISO(start30Key, effectiveTz);

  const activeStudentIds = Array.from(
    new Set(activeLinks.map((s) => String(s.student_id))),
  );
  const activeStudentSet = new Set(activeStudentIds);
  const batchIds = batchRows.map((b) => String(b.id));
  const broadcastIds = broadcastRows.map((b) => String(b.id));

  const [
    enrollmentRows,
    profileRows,
    sessionRows,
    subjectRows,
    linkRows,
    pushSubRows,
  ] = await Promise.all([
    fetchByIdChunks(batchIds, (chunk, from, to) =>
      admin
        .from("batch_enrollments")
        .select("batch_id, student_id")
        .in("batch_id", chunk)
        .range(from, to),
    ),
    fetchByIdChunks(activeStudentIds, (chunk, from, to) =>
      admin
        .from("profiles")
        .select("id, full_name, class_name, avatar_color")
        .in("id", chunk)
        .range(from, to),
    ),
    fetchByIdChunks(activeStudentIds, (chunk, from, to) =>
      admin
        .from("study_sessions")
        .select(
          "id, user_id, subject_id, duration_minutes, started_at, completed_at",
        )
        .in("user_id", chunk)
        .gte("started_at", start30UtcIso)
        .order("started_at", { ascending: false })
        .range(from, to),
    ),
    fetchByIdChunks(activeStudentIds, (chunk, from, to) =>
      admin
        .from("subjects")
        .select("id, user_id, name, color")
        .in("user_id", chunk)
        .range(from, to),
    ),
    broadcastIds.length > 0 && activeStudentIds.length > 0
      ? fetchByIdChunks(broadcastIds, (chunk, from, to) =>
          admin
            .from("broadcast_student_links")
            .select(
              "broadcast_id, student_id, linked_task_id, linked_exam_id, status, readiness_percent, completed_at",
            )
            .in("broadcast_id", chunk)
            .range(from, to),
        )
      : Promise.resolve([]),
    fetchByIdChunks(activeStudentIds, (chunk, from, to) =>
      admin
        .from("push_subscriptions")
        .select("user_id")
        .in("user_id", chunk)
        .range(from, to),
    ),
  ]);

  const broadcastMap = new Map(broadcastRows.map((b) => [String(b.id), b]));
  const activeLinkRows = linkRows.filter((l) =>
    activeStudentSet.has(String(l.student_id)),
  );
  const pushEnabledSet = new Set(
    pushSubRows.map((r) => String(r.user_id)),
  );

  const routineTaskIds = Array.from(
    new Set(
      activeLinkRows
        .filter(
          (l) => broadcastMap.get(String(l.broadcast_id))?.type === "routine",
        )
        .map((l) => l.linked_task_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );
  const testExamIds = Array.from(
    new Set(
      activeLinkRows
        .filter((l) => broadcastMap.get(String(l.broadcast_id))?.type === "test")
        .map((l) => l.linked_exam_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );

  const [liveRoutineTaskRows, liveExamRows] = await Promise.all([
    fetchByIdChunks(routineTaskIds, (chunk, from, to) =>
      admin
        .from("tasks")
        .select("id, last_completed_date")
        .not("broadcast_id", "is", null)
        .in("id", chunk)
        .range(from, to),
    ),
    fetchByIdChunks(testExamIds, (chunk, from, to) =>
      admin
        .from("exams")
        .select("id, broadcast_id, user_id, readiness_percent, syllabus_notes")
        .not("broadcast_id", "is", null)
        .in("id", chunk)
        .range(from, to),
    ),
  ]);

  const liveRoutineDateMap = new Map(
    liveRoutineTaskRows.map((t) => [String(t.id), t.last_completed_date]),
  );
  const liveExamById = new Map(
    liveExamRows.map((e) => [String(e.id), e]),
  );

  // Batch & Enrollment mappings
  const enrolledByBatch = new Map<string, string[]>();
  const batchesByStudent = new Map<string, string[]>();

  for (const en of enrollmentRows) {
    const sid = String(en.student_id);
    if (!activeStudentSet.has(sid)) continue;
    const bid = String(en.batch_id);

    const bList = enrolledByBatch.get(bid) ?? [];
    if (!bList.includes(sid)) {
      bList.push(sid);
      enrolledByBatch.set(bid, bList);
    }

    const sList = batchesByStudent.get(sid) ?? [];
    if (!sList.includes(bid)) {
      sList.push(bid);
      batchesByStudent.set(sid, sList);
    }
  }

  const batches: CommandBatchItem[] = batchRows.map((b) => ({
    id: String(b.id),
    name: b.name,
    subjectName: b.subject_name,
    color: normalizeSubjectColor(b.color),
    repeatDays: sanitizeDaysArray(b.repeat_days),
    startTime: String(b.start_time ?? "16:00").slice(0, 5),
    endTime: String(b.end_time ?? "17:00").slice(0, 5),
    room: b.room ?? null,
    enrolledStudentIds: enrolledByBatch.get(String(b.id)) ?? [],
  }));

  const profileMap = new Map(
    profileRows.map((p) => [String(p.id), p]),
  );
  const rollByStudent = new Map(
    activeLinks.map((l) => [String(l.student_id), l.roll_no ?? null]),
  );

  // Subject Lookup
  const subjectMap = new Map<string, { name: string; color: SubjectColor }>();
  for (const s of subjectRows) {
    subjectMap.set(String(s.id), {
      name: String(s.name ?? "General Study").trim() || "General Study",
      color: normalizeSubjectColor(s.color),
    });
  }

  // Initialize 30-day series skeleton (IST YYYY-MM-DD)
  const dailySeriesMap = new Map<string, DailyComboSeriesItem>();
  const dailySeries30d: DailyComboSeriesItem[] = [];
  for (let offset = 29; offset >= 0; offset -= 1) {
    const dateKey = addDaysToDateKey(todayKey, -offset);
    const entry: DailyComboSeriesItem = {
      dateKey,
      shortLabel: formatDayMonthReverse(dateKey),
      focusMinutesByStudent: {},
      tasksCompletedByStudent: {},
    };
    dailySeries30d.push(entry);
    dailySeriesMap.set(dateKey, entry);
  }

  // Initialize 4 IST slots & 7x4 rhythm matrix
  const slotDefs: Array<{
    slotKey: IstStudySlotKey;
    label: string;
    shortLabel: string;
    color: SubjectColor;
  }> = [
    {
      slotKey: "morning",
      label: "Morning (5AM–12PM)",
      shortLabel: "5AM–12PM",
      color: "amber",
    },
    {
      slotKey: "afternoon",
      label: "Afternoon (12–5PM)",
      shortLabel: "12–5PM",
      color: "cyan",
    },
    {
      slotKey: "evening",
      label: "Evening (5–9PM)",
      shortLabel: "5–9PM",
      color: "violet",
    },
    {
      slotKey: "night",
      label: "Night (9PM–2AM)",
      shortLabel: "9PM–2AM",
      color: "emerald",
    },
  ];

  const timeSlotMap = new Map<IstStudySlotKey, TimeSlotBreakdownAttribution>();
  for (const def of slotDefs) {
    timeSlotMap.set(def.slotKey, { ...def, minutesByStudent: {} });
  }

  const rhythmCellMap = new Map<string, RhythmCellData>();
  const weeklyRhythmMatrix: RhythmCellData[] = [];
  for (let d = 0; d < 7; d += 1) {
    for (const def of slotDefs) {
      const cell: RhythmCellData = {
        dayIndex: d,
        slotKey: def.slotKey,
        minutesByStudent: {},
      };
      weeklyRhythmMatrix.push(cell);
      rhythmCellMap.set(`${d}:${def.slotKey}`, cell);
    }
  }

  // Session Accumulators + Live Focus Event Capture
  const focusTodayByStudent = new Map<string, number>();
  const focus7dByStudent = new Map<string, number>();
  const focusPrev7dByStudent = new Map<string, number>();
  const focus30dByStudent = new Map<string, number>();
  const studentDailyMinutes = new Map<string, Map<string, number>>();
  const subjectBreakdownMap = new Map<string, SubjectBreakdownAttribution>();
  const activityEvents: CommandActivityEvent[] = [];
  const sessionEventsPerStudent = new Map<string, number>();

  for (const session of sessionRows) {
    const mins = Number(session.duration_minutes) || 0;
    if (mins <= 0) continue;

    const uid = String(session.user_id);
    if (!activeStudentSet.has(uid)) continue;

    const startedDate = new Date(session.started_at);
    if (Number.isNaN(startedDate.getTime())) continue;

    const zoned = getZonedDateParts(startedDate, effectiveTz);
    const dateKey = zoned.dateKey;
    if (dateKey < start30Key || dateKey > todayKey) continue;

    // Student totals
    focus30dByStudent.set(uid, (focus30dByStudent.get(uid) ?? 0) + mins);
    if (dateKey === todayKey) {
      focusTodayByStudent.set(uid, (focusTodayByStudent.get(uid) ?? 0) + mins);
    }
    if (dateKey >= cutoff7Key) {
      focus7dByStudent.set(uid, (focus7dByStudent.get(uid) ?? 0) + mins);
    } else if (dateKey >= prev7StartKey && dateKey <= prev7EndKey) {
      focusPrev7dByStudent.set(
        uid,
        (focusPrev7dByStudent.get(uid) ?? 0) + mins,
      );
    }

    // Per-day per-student map for streak
    let dayMap = studentDailyMinutes.get(uid);
    if (!dayMap) {
      dayMap = new Map();
      studentDailyMinutes.set(uid, dayMap);
    }
    dayMap.set(dateKey, (dayMap.get(dateKey) ?? 0) + mins);

    // 30d Daily Series
    const dayEntry = dailySeriesMap.get(dateKey);
    if (dayEntry) {
      dayEntry.focusMinutesByStudent[uid] =
        (dayEntry.focusMinutesByStudent[uid] ?? 0) + mins;
    }

    // Subject attribution
    const subInfo = session.subject_id
      ? subjectMap.get(String(session.subject_id))
      : undefined;
    const rawSubName = subInfo?.name ?? "General Study";
    const normSubKey = rawSubName.trim().toLowerCase();
    const displaySubName = toTitleCase(rawSubName);
    let subEntry = subjectBreakdownMap.get(normSubKey);
    if (!subEntry) {
      subEntry = {
        normalizedKey: normSubKey,
        subjectName: displaySubName,
        color: subInfo?.color ?? "violet",
        minutesByStudent: {},
      };
      subjectBreakdownMap.set(normSubKey, subEntry);
    }
    subEntry.minutesByStudent[uid] =
      (subEntry.minutesByStudent[uid] ?? 0) + mins;

    // IST Slot & 7x4 Rhythm attribution
    const slotKey = resolveIstStudySlot(zoned.hour);
    const slotEntry = timeSlotMap.get(slotKey);
    if (slotEntry) {
      slotEntry.minutesByStudent[uid] =
        (slotEntry.minutesByStudent[uid] ?? 0) + mins;
    }
    const rhythmCell = rhythmCellMap.get(`${zoned.mondayIndex}:${slotKey}`);
    if (rhythmCell) {
      rhythmCell.minutesByStudent[uid] =
        (rhythmCell.minutesByStudent[uid] ?? 0) + mins;
    }

    // Real focus session telemetry event (capped per student so every batch remains fairly represented)
    const prevEventCount = sessionEventsPerStudent.get(uid) ?? 0;
    if (prevEventCount < 3) {
      sessionEventsPerStudent.set(uid, prevEventCount + 1);
      const prof = profileMap.get(uid);
      const eventTs =
        typeof session.completed_at === "string" && session.completed_at
          ? session.completed_at
          : new Date(startedDate.getTime() + mins * 60000).toISOString();
      activityEvents.push({
        id: `session-${session.id}`,
        kind: "focus_session",
        studentId: uid,
        studentName: prof?.full_name?.trim() || "Student",
        rollNo: rollByStudent.get(uid) ?? null,
        description: `Logged ${formatMinsCompact(mins)} study focus on ${displaySubName}`,
        timestampIso: eventTs,
      });
    }
  }

  // Student join telemetry events
  for (const link of activeLinks) {
    const sid = String(link.student_id);
    if (!link.joined_at) continue;
    const prof = profileMap.get(sid);
    activityEvents.push({
      id: `join-${sid}`,
      kind: "joined",
      studentId: sid,
      studentName: prof?.full_name?.trim() || "Student",
      rollNo: link.roll_no ?? null,
      description:
        link.connected_via === "invite_link"
          ? "Joined institute via invite link"
          : "Connected via Student Sync Key",
      timestampIso: String(link.joined_at),
    });
  }

  // Broadcast links attribution
  const hwStatsByStudent = new Map<
    string,
    { done: number; pending: number; overdue: number }
  >();
  const testStatsByStudent = new Map<string, { sum: number; count: number }>();

  const homeworkLinks: CommandHomeworkLinkAttribution[] = [];
  const testReadinessMapByBroadcast = new Map<string, Record<string, number>>();
  const testChapterDoneMapByBroadcast = new Map<
    string,
    Record<string, string[]>
  >();
  const linksByBroadcastId = new Map<string, typeof activeLinkRows>();

  for (const link of activeLinkRows) {
    const bId = String(link.broadcast_id);
    const meta = broadcastMap.get(bId);
    if (!meta) continue;
    const sid = String(link.student_id);

    const arr = linksByBroadcastId.get(bId) ?? [];
    arr.push(link);
    linksByBroadcastId.set(bId, arr);

    if (meta.type === "homework" || meta.type === "routine") {
      const routineDays =
        meta.type === "routine" &&
        Array.isArray(meta.repeat_days) &&
        meta.repeat_days.length > 0
          ? sanitizeDaysArray(meta.repeat_days, [])
          : [0, 1, 2, 3, 4, 5, 6];
      const isRoutineScheduledToday =
        meta.type !== "routine" || routineDays.includes(todayMondayIdx);

      const isDone =
        meta.type === "routine" && link.linked_task_id
          ? liveRoutineDateMap.get(String(link.linked_task_id)) === todayKey
          : link.status === "completed";

      // Do not mark off-day daily routines (e.g. Mon-Sat routine on Sunday) as pending/overdue
      if (meta.type === "routine" && !isRoutineScheduledToday && !isDone) {
        continue;
      }

      const isOverdue =
        !isDone &&
        meta.type === "homework" &&
        Boolean(meta.due_date) &&
        String(meta.due_date) < todayKey;

      const hwStatus: "completed" | "pending" | "overdue" = isDone
        ? "completed"
        : isOverdue
          ? "overdue"
          : "pending";

      homeworkLinks.push({
        broadcastId: bId,
        type: meta.type === "routine" ? "routine" : "homework",
        studentId: sid,
        status: hwStatus,
      });

      const prev = hwStatsByStudent.get(sid) ?? {
        done: 0,
        pending: 0,
        overdue: 0,
      };
      if (hwStatus === "completed") prev.done += 1;
      else if (hwStatus === "overdue") prev.overdue += 1;
      else prev.pending += 1;
      hwStatsByStudent.set(sid, prev);

      if (isDone) {
        let doneDateKey: string | null = null;
        if (meta.type === "routine") {
          doneDateKey = todayKey;
        } else if (link.completed_at) {
          doneDateKey = getDateKeyInTimeZone(
            new Date(link.completed_at),
            effectiveTz,
          );
        }
        if (doneDateKey) {
          const dayEntry = dailySeriesMap.get(doneDateKey);
          if (dayEntry) {
            dayEntry.tasksCompletedByStudent[sid] =
              (dayEntry.tasksCompletedByStudent[sid] ?? 0) + 1;
          }
        }

        if (link.completed_at) {
          const prof = profileMap.get(sid);
          activityEvents.push({
            id: `hw-${bId}-${sid}`,
            kind: "homework_completed",
            studentId: sid,
            studentName: prof?.full_name?.trim() || "Student",
            rollNo: rollByStudent.get(sid) ?? null,
            description: `Completed ${meta.type === "routine" ? "daily routine" : "homework"} "${meta.title}"`,
            timestampIso: String(link.completed_at),
          });
        }
      }
    } else if (meta.type === "test") {
      const liveExam = link.linked_exam_id
        ? liveExamById.get(String(link.linked_exam_id))
        : undefined;
      const readiness = Math.max(
        0,
        Math.min(
          100,
          Math.round(
            liveExam?.readiness_percent ?? Number(link.readiness_percent ?? 0),
          ),
        ),
      );

      const rec = testReadinessMapByBroadcast.get(bId) ?? {};
      rec[sid] = readiness;
      testReadinessMapByBroadcast.set(bId, rec);

      const officialChapters = normalizeChapterMeta(meta.syllabus_chapters);
      if (officialChapters.length > 0 && liveExam?.syllabus_notes) {
        const parsedNotes = parseExamSyllabusPayload(liveExam.syllabus_notes);
        const doneIds = new Set(
          parsedNotes.chapters.filter((c) => c.done).map((c) => c.id),
        );
        const doneTitles = new Set(
          parsedNotes.chapters
            .filter((c) => c.done)
            .map((c) => c.title.toLowerCase()),
        );
        const completedOfficialIds = officialChapters
          .filter(
            (ch) => doneIds.has(ch.id) || doneTitles.has(ch.title.toLowerCase()),
          )
          .map((ch) => ch.id);

        const chMap = testChapterDoneMapByBroadcast.get(bId) ?? {};
        chMap[sid] = completedOfficialIds;
        testChapterDoneMapByBroadcast.set(bId, chMap);
      }

      const prev = testStatsByStudent.get(sid) ?? { sum: 0, count: 0 };
      prev.sum += readiness;
      prev.count += 1;
      testStatsByStudent.set(sid, prev);
    }
  }

  // Sort real activity events descending by timestamp, cap to 40 for client filtering
  activityEvents.sort(
    (a, b) =>
      new Date(b.timestampIso).getTime() - new Date(a.timestampIso).getTime(),
  );

  // Build Students Telemetry Array
  const students: CommandStudentTelemetry[] = activeLinks.map((link) => {
    const sid = String(link.student_id);
    const prof = profileMap.get(sid);

    const focusToday = focusTodayByStudent.get(sid) ?? 0;
    const focus7d = focus7dByStudent.get(sid) ?? 0;
    const focusPrev7d = focusPrev7dByStudent.get(sid) ?? 0;
    const focus30d = focus30dByStudent.get(sid) ?? 0;

    const dayMap = studentDailyMinutes.get(sid);
    let streak = 0;
    if (dayMap && dayMap.size > 0) {
      let cursor = todayKey;
      if ((dayMap.get(cursor) ?? 0) < 15) {
        cursor = addDaysToDateKey(todayKey, -1);
      }
      while ((dayMap.get(cursor) ?? 0) >= 15) {
        streak += 1;
        cursor = addDaysToDateKey(cursor, -1);
      }
    }

    const hw = hwStatsByStudent.get(sid) ?? { done: 0, pending: 0, overdue: 0 };
    const hwTotal = hw.done + hw.pending + hw.overdue;
    const hwPendingAll = hw.pending + hw.overdue;
    const hwRate = hwTotal > 0 ? Math.round((hw.done / hwTotal) * 100) : 100;

    const tst = testStatsByStudent.get(sid);
    const avgTestReadiness =
      tst && tst.count > 0 ? Math.round(tst.sum / tst.count) : 0;

    let cohort: StudentCohortId = "steady";
    if (
      focus7d >= 420 &&
      hw.overdue === 0 &&
      (hwTotal === 0 || hwRate >= 80)
    ) {
      cohort = "champion";
    } else if (
      focus7d < 60 ||
      hw.overdue >= 2 ||
      (hw.overdue > 0 && focus7d < 300)
    ) {
      cohort = "at_risk";
    } else if (focus7d >= 60 && focus7d < 180 && hw.done > 0) {
      cohort = "homework_only";
    }

    return {
      studentId: sid,
      fullName: prof?.full_name?.trim() || "Student",
      rollNo: link.roll_no ?? null,
      className: prof?.class_name ?? null,
      avatarColor: normalizeSubjectColor(prof?.avatar_color),
      batchIds: batchesByStudent.get(sid) ?? [],
      focusMinutesTodayIst: focusToday,
      focusMinutes7d: focus7d,
      focusMinutesPrev7d: focusPrev7d,
      focusMinutes30d: focus30d,
      currentStreakDays: streak,
      homeworkDoneCount: hw.done,
      homeworkPendingCount: hwPendingAll,
      homeworkOverdueCount: hw.overdue,
      avgTestReadiness,
      testCount: tst?.count ?? 0,
      pushEnabled: pushEnabledSet.has(sid),
      cohort,
    };
  });

  // Test Items (with live chapter-level completion)
  const testItems: CommandTestItem[] = broadcastRows
    .filter((b) => b.type === "test")
    .map((b) => {
      const bId = String(b.id);
      const examDateStr = b.exam_date ? String(b.exam_date) : null;
      const daysLeft = examDateStr
        ? getDaysDifferenceFromKeys(examDateStr, todayKey)
        : null;
      return {
        id: bId,
        title: b.title,
        subjectName: b.subject_name ?? "General",
        examDate: examDateStr,
        daysLeft,
        isUpcomingOrToday: daysLeft !== null && daysLeft >= 0,
        readinessByStudent: testReadinessMapByBroadcast.get(bId) ?? {},
        chapters: normalizeChapterMeta(b.syllabus_chapters),
        chapterDoneByStudent: testChapterDoneMapByBroadcast.get(bId) ?? {},
      };
    });

  // Recent Active Broadcasts (capped to 40 so every batch filter preserves recent matches)
  const recentBroadcasts: CommandRecentBroadcastItem[] = broadcastRows
    .slice(0, 40)
    .map((b) => {
      const bId = String(b.id);
      const bType =
        b.type === "test"
          ? "test"
          : b.type === "routine"
            ? "routine"
            : "homework";
      const routineDays =
        bType === "routine" &&
        Array.isArray(b.repeat_days) &&
        b.repeat_days.length > 0
          ? sanitizeDaysArray(b.repeat_days, [])
          : [0, 1, 2, 3, 4, 5, 6];
      const isScheduledToday =
        bType !== "routine" || routineDays.includes(todayMondayIdx);

      const links = linksByBroadcastId.get(bId) ?? [];
      const targetedStudentIds = links.map((l) => String(l.student_id));
      const completedStudentIds: string[] = [];
      const pendingStudentIds: string[] = [];
      const readinessByStudent: Record<string, number> = {};

      let readinessSum = 0;
      let lowReadinessCount = 0;

      for (const l of links) {
        const sid = String(l.student_id);
        if (bType === "test") {
          const liveVal = l.linked_exam_id
            ? liveExamById.get(String(l.linked_exam_id))?.readiness_percent
            : undefined;
          const r = Math.max(
            0,
            Math.min(100, Math.round(liveVal ?? Number(l.readiness_percent ?? 0))),
          );
          readinessByStudent[sid] = r;
          readinessSum += r;
          if (r >= 50) completedStudentIds.push(sid);
          else {
            pendingStudentIds.push(sid);
            lowReadinessCount += 1;
          }
        } else {
          const isDone =
            bType === "routine" && l.linked_task_id
              ? liveRoutineDateMap.get(String(l.linked_task_id)) === todayKey
              : l.status === "completed";
          if (isDone) completedStudentIds.push(sid);
          else if (isScheduledToday) pendingStudentIds.push(sid);
        }
      }

      return {
        id: bId,
        type: bType,
        title: b.title,
        subjectName: b.subject_name ?? "General",
        batchId: b.batch_id ? String(b.batch_id) : null,
        dueDate: b.due_date ?? null,
        examDate: b.exam_date ?? null,
        completedCount: completedStudentIds.length,
        pendingCount: pendingStudentIds.length,
        lowReadinessCount,
        totalCount: targetedStudentIds.length,
        avgReadiness:
          bType === "test" && targetedStudentIds.length > 0
            ? Math.round(readinessSum / targetedStudentIds.length)
            : null,
        isScheduledToday,
        targetedStudentIds,
        pendingStudentIds,
        completedStudentIds,
        readinessByStudent,
      };
    });

  const teacherName =
    teacherProfRes.data?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : (user.email?.split("@")[0] ?? "Teacher"));

  const sortedUpcomingTests = testItems
    .filter((t) => t.examDate !== null && t.daysLeft !== null && t.daysLeft >= 0)
    .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));

  let upcomingTestAlert: CommandUpcomingTestAlert | null = null;
  const nearestTest = sortedUpcomingTests[0];
  if (nearestTest && nearestTest.examDate && nearestTest.daysLeft !== null) {
    const entries = Object.entries(nearestTest.readinessByStudent);
    const targetCount = entries.length;
    const avgReadiness =
      targetCount > 0
        ? Math.round(
            entries.reduce((sum, [, val]) => sum + val, 0) / targetCount,
          )
        : 0;
    const lowReadinessCount = entries.filter(([, val]) => val < 50).length;

    let weakestChapter: CommandUpcomingTestAlert["weakestChapter"] = null;
    if (nearestTest.chapters.length > 0 && targetCount > 0) {
      let lowestPct = Number.POSITIVE_INFINITY;
      for (const ch of nearestTest.chapters) {
        let doneCount = 0;
        for (const [sid] of entries) {
          const doneIds = nearestTest.chapterDoneByStudent[sid] ?? [];
          if (doneIds.includes(ch.id)) doneCount += 1;
        }
        const completionPercent = Math.round((doneCount / targetCount) * 100);
        if (completionPercent < lowestPct) {
          lowestPct = completionPercent;
          weakestChapter = {
            title: ch.title,
            completionPercent,
            pendingCount: Math.max(0, targetCount - doneCount),
          };
        }
      }
    }

    upcomingTestAlert = {
      id: nearestTest.id,
      title: nearestTest.title,
      subjectName: nearestTest.subjectName,
      examDate: nearestTest.examDate,
      daysUntil: nearestTest.daysLeft,
      avgReadiness,
      targetCount,
      lowReadinessCount,
      weakestChapter,
    };
  }

  const slicedActivity = activityEvents.slice(0, 120);

  return {
    institute: {
      id: instRow.id,
      name: instRow.name,
      joinCode: instRow.join_code,
      coachingType: instRow.coaching_type ?? "Coaching Institute",
      city: instRow.city ?? null,
    },
    teacherName,
    generatedAtIso,
    istMeta: {
      todayKey,
      todayMondayIdx,
      nowIstMinutes,
    },
    batches,
    students,
    dailySeries30d,
    subjectBreakdowns30d: Array.from(subjectBreakdownMap.values()),
    timeSlotBreakdowns30d: slotDefs.map((d) => timeSlotMap.get(d.slotKey)!),
    weeklyRhythmMatrix,
    homeworkLinks,
    testItems,
    upcomingTestAlert,
    recentBroadcasts,
    activityEvents: slicedActivity,
    recentActivity: slicedActivity.slice(0, 8),
  };
}
