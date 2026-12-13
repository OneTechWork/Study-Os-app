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
import type { SubjectColor, TaskPriority } from "@/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface HeatmapDayItem {
  date: string; // YYYY-MM-DD (IST)
  label: string; // e.g. "Mon, Dec 12"
  dayShort: string; // e.g. "Mon"
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface StudentSubjectFocusItem {
  subjectName: string;
  color: SubjectColor;
  minutes: number;
  percentage: number;
}

export interface StudentDailyTrendItem {
  dateKey: string;
  shortLabel: string; // e.g. "Dec 12"
  minutes: number;
  sessionCount: number;
  topSubject: string | null;
  rollingAvg7dMinutes: number;
  dailyGoalMinutes: number;
}

export type SubjectMatrixStatus =
  | "blind_spot"
  | "surface_ticking"
  | "stronghold"
  | "needs_practice"
  | "steady";

export interface StudentSubjectMatrixItem {
  subjectName: string;
  color: SubjectColor;
  minutes30d: number;
  testReadiness: number | null;
  testCount: number;
  chaptersDone: number;
  chaptersTotal: number;
  status: SubjectMatrixStatus;
}

export interface StudentWeekdayItem {
  dayIndex: number; // 0 = Mon .. 6 = Sun
  dayLabel: string;
  minutes: number;
  sessionCount: number;
}

export type StudentClockSlotKey =
  | "morning"
  | "afternoon"
  | "evening"
  | "late_night";

export interface StudentTimeSlotItem {
  slotKey: StudentClockSlotKey;
  label: string;
  shortLabel: string;
  minutes: number;
  percentage: number;
  color: SubjectColor;
}

export interface StudentChapterProgressItem {
  id: string;
  title: string;
  done: boolean;
}

export interface StudentTestSeriesPoint {
  id: string;
  broadcastId: string;
  title: string;
  subjectName: string;
  examDate: string | null;
  readinessPercent: number;
  chaptersDone: number;
  chaptersTotal: number;
  chapters: StudentChapterProgressItem[];
}

export interface StudentHomeworkHistoryItem {
  broadcastId: string;
  type: "homework" | "routine";
  title: string;
  description: string | null;
  subjectName: string;
  priority: TaskPriority;
  dueDate: string | null;
  repeatDays: number[] | null;
  isScheduledToday: boolean;
  status: "pending" | "completed";
  completedAt: string | null;
  createdAt: string;
}

export interface StudentTestHistoryItem {
  broadcastId: string;
  title: string;
  subjectName: string;
  examDate: string | null;
  startTime: string | null;
  room: string | null;
  daysLeft: number | null;
  readinessPercent: number;
  chaptersDone: number;
  chaptersTotal: number;
  chapters: StudentChapterProgressItem[];
  createdAt: string;
}

export interface InstituteStudentReportData {
  institute: {
    id: string;
    name: string;
    subjects: string[];
  };
  student: {
    studentId: string;
    fullName: string;
    className: string | null;
    schoolName: string | null;
    streamOrBoard: string | null;
    bio: string | null;
    avatarColor: SubjectColor;
    rollNo: string | null;
    connectedVia: string;
    joinedAt: string;
    profileCreatedAt: string | null;
    dailyGoalHours: number;
    daysSinceJoined: number;
    effectiveDays30d: number;
    effectiveDays90d: number;
  };
  batches: Array<{
    id: string;
    name: string;
    subjectName: string;
    color: SubjectColor;
    startTime: string;
    endTime: string;
    room: string | null;
  }>;
  metrics: {
    focusMinutes7d: number;
    focusMinutes30d: number;
    focusMinutes90d: number;
    totalSessions30d: number;
    avgSessionMinutes30d: number;
    activeDays14d: number;
    activeDays30d: number;
    activeDays90d: number;
    currentStreakDays: number;
    longestStreak90d: number;
    totalHomeworkCount: number;
    completedHomeworkCount: number;
    pendingHomeworkCount: number;
    homeworkCompletionRate: number | null;
    avgTestReadiness: number | null;
    testCount: number;
    momentumScore: number | null;
    momentumLabel: string;
    momentumWeightsSummary: string;
  };
  peerBenchmark: {
    hasPeers: boolean;
    peerCount: number;
    peerScopeLabel: string;
    batchAvgFocusMinutes7d: number;
    deltaMinutes7d: number;
  };
  dailyTrend30d: StudentDailyTrendItem[];
  subjectFocus30d: StudentSubjectFocusItem[];
  subjectMatrix: StudentSubjectMatrixItem[];
  weekdayBreakdown30d: StudentWeekdayItem[];
  weekdayVsWeekendShare: {
    weekdayMinutes: number;
    weekendMinutes: number;
    weekdayPct: number;
    weekendPct: number;
  };
  timeSlotBreakdown30d: StudentTimeSlotItem[];
  chronotypeLabel: string;
  sessionQuality30d: {
    totalSessions: number;
    avgSessionMinutes: number;
    longestSessionMinutes: number;
    fragmentedCount: number;
    pomodoroCount: number;
    deepWorkCount: number;
  };
  testReadinessSeries: StudentTestSeriesPoint[];
  diagnosticInsights: {
    strength: string;
    bottleneck: string;
    hasCriticalRisk: boolean;
    suggestedAction: {
      label: string;
      defaultSubject: string;
      defaultTitle: string;
    };
  };
  heatmap90d: HeatmapDayItem[];
  homeworkHistory: StudentHomeworkHistoryItem[];
  testHistory: StudentTestHistoryItem[];
}

const WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatPersonName(raw: string | null | undefined): string {
  const clean = (raw ?? "").trim();
  if (!clean) return "Student";
  return clean
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (word.length <= 2 && word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function toTitleCaseSubject(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "General Study";
  return clean
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (word.length <= 2 && word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function resolveClockSlot(hour: number): StudentClockSlotKey {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "late_night";
}

function getHeatmapLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes <= 45) return 1;
  if (minutes <= 120) return 2;
  if (minutes <= 240) return 3;
  return 4;
}

export async function getInstituteStudentReport(
  studentId: string,
): Promise<InstituteStudentReportData | null> {
  const cleanStudentId = studentId?.trim();
  if (!cleanStudentId || !UUID_REGEX.test(cleanStudentId)) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const admin = createAdminClient();
  const { data: instRow } = await admin
    .from("institutes")
    .select("id, name, subjects")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!instRow) return null;

  // Strict privacy boundary: student must be actively connected to this institute
  const [{ data: membership }, { data: teacherProfile }] = await Promise.all([
    admin
      .from("institute_students")
      .select("id, student_id, roll_no, status, connected_via, joined_at")
      .eq("institute_id", instRow.id)
      .eq("student_id", cleanStudentId)
      .eq("status", "active")
      .maybeSingle(),
    admin.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
  ]);

  if (!membership) {
    return null;
  }

  const reportTimeZone = await getInstituteRequestTimeZone(
    teacherProfile?.timezone,
  );
  const now = new Date();
  const istNowParts = getZonedDateParts(now, reportTimeZone);
  const todayKey = istNowParts.dateKey;
  const todayMondayIdx = istNowParts.mondayIndex;

  const start90Key = addDaysToDateKey(todayKey, -89);
  const cutoff30Key = addDaysToDateKey(todayKey, -29);
  const cutoff14Key = addDaysToDateKey(todayKey, -13);
  const cutoff7Key = addDaysToDateKey(todayKey, -6);

  const start90UtcIso = getStartOfDayUTCISO(start90Key, reportTimeZone);
  const cutoff7UtcIso = getStartOfDayUTCISO(cutoff7Key, reportTimeZone);

  const [
    profileRes,
    enrollmentsRes,
    instBatchesRes,
    sessionRows,
    subjectsRes,
    broadcastsRes,
    linksRes,
    examsRes,
    activeInstituteStudents,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, full_name, class_name, school_name, stream_or_board, bio, avatar_color, daily_goal_hours, created_at",
      )
      .eq("id", cleanStudentId)
      .maybeSingle(),
    admin
      .from("batch_enrollments")
      .select("batch_id")
      .eq("student_id", cleanStudentId),
    admin
      .from("institute_batches")
      .select("id, name, subject_name, color, start_time, end_time, room")
      .eq("institute_id", instRow.id),
    fetchAllPaged((from, to) =>
      admin
        .from("study_sessions")
        .select("id, user_id, subject_id, duration_minutes, started_at")
        .eq("user_id", cleanStudentId)
        .gte("started_at", start90UtcIso)
        .order("started_at", { ascending: true })
        .range(from, to),
    ),
    admin
      .from("subjects")
      .select("id, name, color")
      .eq("user_id", cleanStudentId),
    fetchAllPaged((from, to) =>
      admin
        .from("institute_broadcasts")
        .select(
          "id, type, title, description, subject_name, priority, due_date, repeat_days, exam_date, start_time, room, syllabus_chapters, created_at",
        )
        .eq("institute_id", instRow.id)
        .order("created_at", { ascending: false })
        .range(from, to),
    ),
    fetchAllPaged((from, to) =>
      admin
        .from("broadcast_student_links")
        .select(
          "id, broadcast_id, linked_task_id, linked_exam_id, status, readiness_percent, completed_at",
        )
        .eq("student_id", cleanStudentId)
        .range(from, to),
    ),
    admin
      .from("exams")
      .select("id, broadcast_id, readiness_percent, syllabus_notes, exam_date")
      .eq("user_id", cleanStudentId)
      .not("broadcast_id", "is", null),
    fetchAllPaged((from, to) =>
      admin
        .from("institute_students")
        .select("student_id")
        .eq("institute_id", instRow.id)
        .eq("status", "active")
        .range(from, to),
    ),
  ]);

  const prof = profileRes.data;
  const activeInstituteSet = new Set(
    activeInstituteStudents.map((s) => String(s.student_id)),
  );

  // Account-age normalization in IST
  const accountBaselineIso =
    prof?.created_at ?? membership.joined_at ?? now.toISOString();
  const parsedCreatedDate = new Date(accountBaselineIso);
  const accountStartKey = Number.isNaN(parsedCreatedDate.getTime())
    ? todayKey
    : getDateKeyInTimeZone(parsedCreatedDate, reportTimeZone);
  const daysSinceJoined = Math.max(
    1,
    getDaysDifferenceFromKeys(todayKey, accountStartKey) + 1,
  );
  const effectiveDays30d = Math.min(30, daysSinceJoined);
  const effectiveDays90d = Math.min(90, daysSinceJoined);

  const rawGoalHours = Number(prof?.daily_goal_hours);
  const dailyGoalHours =
    Number.isFinite(rawGoalHours) && rawGoalHours > 0 ? rawGoalHours : 2;
  const dailyGoalMinutes = Math.round(dailyGoalHours * 60);

  const enrolledBatchIds = new Set(
    (enrollmentsRes.data ?? []).map((e) => String(e.batch_id)),
  );
  const batches = (instBatchesRes.data ?? [])
    .filter((b) => enrolledBatchIds.has(String(b.id)))
    .map((b) => ({
      id: String(b.id),
      name: b.name,
      subjectName: b.subject_name,
      color: normalizeSubjectColor(b.color),
      startTime: String(b.start_time ?? "16:00").slice(0, 5),
      endTime: String(b.end_time ?? "17:00").slice(0, 5),
      room: b.room ?? null,
    }));

  // Same-batch Peer Benchmark computation
  const enrolledIdsList = batches.map((b) => b.id);
  let peerStudentIds: string[] = [];
  let peerScopeLabel = `${instRow.name} Students`;

  if (enrolledIdsList.length > 0) {
    const batchEnrollRows = await fetchByIdChunks(
      enrolledIdsList,
      (chunk, from, to) =>
        admin
          .from("batch_enrollments")
          .select("student_id")
          .in("batch_id", chunk)
          .range(from, to),
    );
    peerStudentIds = Array.from(
      new Set(
        batchEnrollRows
          .map((r) => String(r.student_id))
          .filter((sid) => activeInstituteSet.has(sid)),
      ),
    );
    peerScopeLabel =
      batches.length === 1
        ? batches[0].name
        : `${batches.length} Enrolled Batches`;
  } else {
    peerStudentIds = Array.from(activeInstituteSet);
  }

  const peerCount = peerStudentIds.length;
  const otherPeerIds = peerStudentIds.filter((id) => id !== cleanStudentId);
  let batchAvgFocusMinutes7d = 0;

  if (peerCount > 1 && otherPeerIds.length > 0) {
    const peerSessions = await fetchByIdChunks(
      otherPeerIds,
      (chunk, from, to) =>
        admin
          .from("study_sessions")
          .select("user_id, duration_minutes, started_at")
          .in("user_id", chunk)
          .gte("started_at", cutoff7UtcIso)
          .range(from, to),
    );

    let totalOtherMinutes7d = 0;
    for (const ps of peerSessions) {
      const m = Number(ps.duration_minutes) || 0;
      if (m <= 0) continue;
      const d = new Date(ps.started_at);
      if (Number.isNaN(d.getTime())) continue;
      const dk = getDateKeyInTimeZone(d, reportTimeZone);
      if (dk >= cutoff7Key && dk <= todayKey) {
        totalOtherMinutes7d += m;
      }
    }
    batchAvgFocusMinutes7d = Math.round(
      totalOtherMinutes7d / otherPeerIds.length,
    );
  }

  // Subject Lookup
  const subjectMap = new Map<string, { name: string; color: SubjectColor }>();
  for (const s of subjectsRes.data ?? []) {
    subjectMap.set(String(s.id), {
      name: String(s.name).trim() || "Subject",
      color: normalizeSubjectColor(s.color),
    });
  }

  // Study Session Aggregations (90d / 30d / 7d in IST)
  let focusMinutes7d = 0;
  let focusMinutes30d = 0;
  let focusMinutes90d = 0;
  let totalSessions30d = 0;
  let longestSessionMinutes = 0;
  let fragmentedCount = 0;
  let pomodoroCount = 0;
  let deepWorkCount = 0;

  const minutesByDateKey = new Map<string, number>();
  const dayDetails30d = new Map<
    string,
    {
      minutes: number;
      sessionCount: number;
      subjectMinutes: Map<string, number>;
    }
  >();

  const subjectMinutes30dMap = new Map<
    string,
    { subjectName: string; color: SubjectColor; minutes: number }
  >();

  const weekdayAccum = WEEKDAY_NAMES.map((dayLabel, dayIndex) => ({
    dayIndex,
    dayLabel,
    minutes: 0,
    sessionCount: 0,
  }));

  const clockSlotTotals: Record<StudentClockSlotKey, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
    late_night: 0,
  };

  for (const session of sessionRows) {
    const mins = Number(session.duration_minutes) || 0;
    if (mins <= 0) continue;

    const startedAt = new Date(session.started_at);
    if (Number.isNaN(startedAt.getTime())) continue;

    const zoned = getZonedDateParts(startedAt, reportTimeZone);
    const dateKey = zoned.dateKey;
    if (dateKey < start90Key || dateKey > todayKey) continue;

    focusMinutes90d += mins;
    minutesByDateKey.set(dateKey, (minutesByDateKey.get(dateKey) ?? 0) + mins);

    if (dateKey >= cutoff7Key) {
      focusMinutes7d += mins;
    }

    if (dateKey >= cutoff30Key) {
      focusMinutes30d += mins;
      totalSessions30d += 1;

      if (mins > longestSessionMinutes) longestSessionMinutes = mins;
      if (mins < 20) fragmentedCount += 1;
      else if (mins < 50) pomodoroCount += 1;
      else deepWorkCount += 1;

      const wd = weekdayAccum[zoned.mondayIndex];
      if (wd) {
        wd.minutes += mins;
        wd.sessionCount += 1;
      }

      const slotKey = resolveClockSlot(zoned.hour);
      clockSlotTotals[slotKey] += mins;

      const subInfo = session.subject_id
        ? subjectMap.get(String(session.subject_id))
        : undefined;
      const rawSubName = subInfo?.name ?? "General Study";
      const subName = toTitleCaseSubject(rawSubName);
      const subColor: SubjectColor = subInfo?.color ?? "violet";
      const bucketKey = subName.trim().toLowerCase();

      const prevSub = subjectMinutes30dMap.get(bucketKey);
      if (prevSub) {
        prevSub.minutes += mins;
      } else {
        subjectMinutes30dMap.set(bucketKey, {
          subjectName: subName,
          color: subColor,
          minutes: mins,
        });
      }

      let dayInfo = dayDetails30d.get(dateKey);
      if (!dayInfo) {
        dayInfo = {
          minutes: 0,
          sessionCount: 0,
          subjectMinutes: new Map(),
        };
        dayDetails30d.set(dateKey, dayInfo);
      }
      dayInfo.minutes += mins;
      dayInfo.sessionCount += 1;
      dayInfo.subjectMinutes.set(
        subName,
        (dayInfo.subjectMinutes.get(subName) ?? 0) + mins,
      );
    }
  }

  const avgSessionMinutes30d =
    totalSessions30d > 0 ? Math.round(focusMinutes30d / totalSessions30d) : 0;

  // Consistency Streaks (>= 15 mins logged in IST)
  const qualifiedKeys = new Set<string>();
  let activeDays14d = 0;
  let activeDays30d = 0;
  let activeDays90d = 0;

  for (const [k, mins] of minutesByDateKey.entries()) {
    if (mins > 0) {
      activeDays90d += 1;
      if (k >= cutoff30Key) activeDays30d += 1;
      if (k >= cutoff14Key) activeDays14d += 1;
    }
    if (mins >= 15) qualifiedKeys.add(k);
  }

  let currentStreakDays = 0;
  let cursor = todayKey;
  if (!qualifiedKeys.has(cursor)) {
    cursor = addDaysToDateKey(todayKey, -1);
  }
  while (qualifiedKeys.has(cursor)) {
    currentStreakDays += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  let longestStreak90d = 0;
  const sortedQualified = Array.from(qualifiedKeys).sort();
  let running = 0;
  for (let i = 0; i < sortedQualified.length; i += 1) {
    if (
      i === 0 ||
      getDaysDifferenceFromKeys(sortedQualified[i], sortedQualified[i - 1]) !==
        1
    ) {
      running = 1;
    } else {
      running += 1;
    }
    if (running > longestStreak90d) {
      longestStreak90d = running;
    }
  }

  // 30-Day Daily Trend + 7-Day Trailing Rolling Moving Average
  const dailyTrend30d: StudentDailyTrendItem[] = [];
  for (let offset = 29; offset >= 0; offset -= 1) {
    const dateKey = addDaysToDateKey(todayKey, -offset);
    const { fullDateLabel } = getDayAndMonthLabels(dateKey);
    const dayInfo = dayDetails30d.get(dateKey);
    const dayMins = dayInfo?.minutes ?? 0;

    let topSubject: string | null = null;
    if (dayInfo && dayInfo.subjectMinutes.size > 0) {
      let bestMins = -1;
      for (const [sName, sMins] of dayInfo.subjectMinutes.entries()) {
        if (sMins > bestMins) {
          bestMins = sMins;
          topSubject = sName;
        }
      }
    }

    let rollingSum = 0;
    let rollingDenom = 0;
    for (let lookback = 0; lookback < 7; lookback += 1) {
      const lbKey = addDaysToDateKey(dateKey, -lookback);
      if (lbKey >= accountStartKey || (minutesByDateKey.get(lbKey) ?? 0) > 0) {
        rollingSum += minutesByDateKey.get(lbKey) ?? 0;
        rollingDenom += 1;
      }
    }
    const rollingAvg7dMinutes =
      rollingDenom > 0 ? Math.round(rollingSum / rollingDenom) : dayMins;

    dailyTrend30d.push({
      dateKey,
      shortLabel: fullDateLabel,
      minutes: dayMins,
      sessionCount: dayInfo?.sessionCount ?? 0,
      topSubject,
      rollingAvg7dMinutes,
      dailyGoalMinutes,
    });
  }

  // 90-Day Heatmap Array
  const heatmap90d: HeatmapDayItem[] = [];
  for (let offset = 89; offset >= 0; offset -= 1) {
    const dateKey = addDaysToDateKey(todayKey, -offset);
    const { dayLabel, fullDateLabel } = getDayAndMonthLabels(dateKey);
    const mins = minutesByDateKey.get(dateKey) ?? 0;
    heatmap90d.push({
      date: dateKey,
      label: `${dayLabel}, ${fullDateLabel}`,
      dayShort: dayLabel,
      minutes: mins,
      level: getHeatmapLevel(mins),
    });
  }

  // Subject-Wise 30d Breakdown
  const subjectFocus30d: StudentSubjectFocusItem[] = Array.from(
    subjectMinutes30dMap.values(),
  )
    .sort((a, b) => b.minutes - a.minutes)
    .map((entry) => ({
      subjectName: entry.subjectName,
      color: entry.color,
      minutes: entry.minutes,
      percentage:
        focusMinutes30d > 0
          ? Math.round((entry.minutes / focusMinutes30d) * 100)
          : 0,
    }));

  // Weekday vs Weekend Share (30d)
  const weekdayMinutes = weekdayAccum
    .slice(0, 5)
    .reduce((sum, w) => sum + w.minutes, 0);
  const weekendMinutes = weekdayAccum
    .slice(5)
    .reduce((sum, w) => sum + w.minutes, 0);
  const totalWdWe = weekdayMinutes + weekendMinutes;
  const weekdayPct =
    totalWdWe > 0 ? Math.round((weekdayMinutes / totalWdWe) * 100) : 0;
  const weekendPct = totalWdWe > 0 ? 100 - weekdayPct : 0;

  // IST Study Clock & Chronotype
  const clockDefs: Array<{
    slotKey: StudentClockSlotKey;
    label: string;
    shortLabel: string;
    chronotype: string;
    color: SubjectColor;
  }> = [
    {
      slotKey: "morning",
      label: "Morning (5AM–12PM)",
      shortLabel: "Morning",
      chronotype: "Morning Lark",
      color: "amber",
    },
    {
      slotKey: "afternoon",
      label: "Afternoon (12–5PM)",
      shortLabel: "Afternoon",
      chronotype: "Afternoon Grinder",
      color: "cyan",
    },
    {
      slotKey: "evening",
      label: "Evening (5–9PM)",
      shortLabel: "Evening",
      chronotype: "Evening Focused",
      color: "violet",
    },
    {
      slotKey: "late_night",
      label: "Late Night (9PM–5AM)",
      shortLabel: "Late Night",
      chronotype: "Night Owl",
      color: "emerald",
    },
  ];

  const timeSlotBreakdown30d: StudentTimeSlotItem[] = clockDefs.map((def) => {
    const mins = clockSlotTotals[def.slotKey];
    return {
      slotKey: def.slotKey,
      label: def.label,
      shortLabel: def.shortLabel,
      minutes: mins,
      percentage:
        focusMinutes30d > 0 ? Math.round((mins / focusMinutes30d) * 100) : 0,
      color: def.color,
    };
  });

  let chronotypeLabel = "Awaiting Study Data";
  if (focusMinutes30d > 0) {
    let bestDef = clockDefs[0];
    let bestMins = -1;
    for (const def of clockDefs) {
      if (clockSlotTotals[def.slotKey] > bestMins) {
        bestMins = clockSlotTotals[def.slotKey];
        bestDef = def;
      }
    }
    chronotypeLabel = bestDef.chronotype;
  }

  // Institute-Scoped Broadcasts & Live Progress
  const linkByBroadcast = new Map(
    linksRes.map((l) => [String(l.broadcast_id), l]),
  );

  const routineTaskIds = linksRes
    .map((l) => l.linked_task_id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);

  const syncedTasks = await fetchByIdChunks(
    routineTaskIds,
    (chunk, from, to) =>
      admin
        .from("tasks")
        .select("id, status, repeat_days, last_completed_date")
        .eq("user_id", cleanStudentId)
        .not("broadcast_id", "is", null)
        .in("id", chunk)
        .range(from, to),
  );

  const taskMap = new Map(syncedTasks.map((t) => [String(t.id), t]));
  const examById = new Map(
    (examsRes.data ?? []).map((e) => [String(e.id), e]),
  );
  const examByBroadcastId = new Map<
    string,
    NonNullable<typeof examsRes.data>[number]
  >();
  for (const e of examsRes.data ?? []) {
    if (e.broadcast_id) {
      examByBroadcastId.set(String(e.broadcast_id), e);
    }
  }

  const homeworkHistory: StudentHomeworkHistoryItem[] = [];
  const testHistory: StudentTestHistoryItem[] = [];

  for (const b of broadcastsRes) {
    const bId = String(b.id);
    const link = linkByBroadcast.get(bId);
    if (!link) continue;

    if (b.type === "homework" || b.type === "routine") {
      const linkedTask = link.linked_task_id
        ? taskMap.get(String(link.linked_task_id))
        : undefined;

      const parsedRepeatDays =
        b.type === "routine"
          ? sanitizeDaysArray(b.repeat_days, [0, 1, 2, 3, 4, 5])
          : null;
      const isScheduledToday =
        b.type !== "routine" ||
        (parsedRepeatDays?.includes(todayMondayIdx) ?? true);

      let status: "pending" | "completed" =
        link.status === "completed" ? "completed" : "pending";

      if (linkedTask) {
        if (b.type === "routine") {
          status =
            linkedTask.last_completed_date === todayKey
              ? "completed"
              : "pending";
        } else {
          status = linkedTask.status === "completed" ? "completed" : "pending";
        }
      } else if (b.type === "routine" && link.completed_at) {
        status =
          getDateKeyInTimeZone(new Date(link.completed_at), reportTimeZone) ===
          todayKey
            ? "completed"
            : "pending";
      }

      const rawPriority = String(b.priority || "medium");
      const priority: TaskPriority =
        rawPriority === "low" || rawPriority === "high"
          ? rawPriority
          : "medium";

      homeworkHistory.push({
        broadcastId: bId,
        type: b.type === "routine" ? "routine" : "homework",
        title: b.title,
        description: b.description ?? null,
        subjectName: toTitleCaseSubject(b.subject_name ?? "General"),
        priority,
        dueDate: b.due_date ?? null,
        repeatDays: parsedRepeatDays,
        isScheduledToday,
        status,
        completedAt: status === "completed" ? (link.completed_at ?? null) : null,
        createdAt: b.created_at,
      });
    } else if (b.type === "test") {
      const liveExam =
        (link.linked_exam_id
          ? examById.get(String(link.linked_exam_id))
          : undefined) ?? examByBroadcastId.get(bId);

      const parsedNotes = parseExamSyllabusPayload(liveExam?.syllabus_notes);
      const rawChapters = Array.isArray(b.syllabus_chapters)
        ? b.syllabus_chapters
        : [];
      const officialCount = rawChapters.length;

      const chapters: StudentChapterProgressItem[] = [];
      let chaptersDone = 0;
      let chaptersTotal =
        officialCount > 0 ? officialCount : parsedNotes.chapters.length;

      if (officialCount > 0) {
        const doneById = new Map(
          parsedNotes.chapters.map((c) => [c.id, c.done]),
        );
        const doneByTitle = new Map(
          parsedNotes.chapters.map((c) => [c.title.toLowerCase(), c.done]),
        );
        rawChapters.forEach((rawCh, idx) => {
          const obj = rawCh as { id?: string; title?: string };
          const chId =
            typeof obj.id === "string" && obj.id ? obj.id : `ch-${idx}`;
          const chTitle = String(obj.title ?? "").trim() || `Chapter ${idx + 1}`;
          const isDone =
            doneById.get(chId) ??
            doneByTitle.get(chTitle.toLowerCase()) ??
            false;
          if (isDone) chaptersDone += 1;
          chapters.push({ id: chId, title: chTitle, done: isDone });
        });
      } else {
        for (const ch of parsedNotes.chapters) {
          if (ch.done) chaptersDone += 1;
          chapters.push({ id: ch.id, title: ch.title, done: ch.done });
        }
        chaptersTotal = parsedNotes.chapters.length;
      }

      const rawReadiness = Number(
        liveExam?.readiness_percent ?? link.readiness_percent ?? 0,
      );
      const readinessPercent = Math.max(
        0,
        Math.min(100, Math.round(Number.isNaN(rawReadiness) ? 0 : rawReadiness)),
      );

      const examDateStr = liveExam?.exam_date ?? b.exam_date ?? null;
      const daysLeft = examDateStr
        ? getDaysDifferenceFromKeys(String(examDateStr), todayKey)
        : null;

      testHistory.push({
        broadcastId: bId,
        title: b.title,
        subjectName: toTitleCaseSubject(b.subject_name ?? "General"),
        examDate: examDateStr,
        startTime: b.start_time ? String(b.start_time).slice(0, 5) : null,
        room: b.room ?? null,
        daysLeft,
        readinessPercent,
        chaptersDone,
        chaptersTotal,
        chapters,
        createdAt: b.created_at,
      });
    }
  }

  // Evaluate active homework count accurately (exclude uncompleted off-day routines)
  const actionableHomework = homeworkHistory.filter(
    (h) => h.isScheduledToday || h.status === "completed",
  );
  const completedHomeworkCount = actionableHomework.filter(
    (h) => h.status === "completed",
  ).length;
  const totalHomeworkCount = actionableHomework.length;
  const pendingHomeworkCount = totalHomeworkCount - completedHomeworkCount;
  const homeworkCompletionRate: number | null =
    totalHomeworkCount > 0
      ? Math.round((completedHomeworkCount / totalHomeworkCount) * 100)
      : null;

  const avgTestReadiness: number | null =
    testHistory.length > 0
      ? Math.round(
          testHistory.reduce((sum, t) => sum + t.readinessPercent, 0) /
            testHistory.length,
        )
      : null;

  // Dynamic Weight Re-Normalization for Momentum Score (35 Study Consistency / 35 HW / 30 Tests)
  const momentumComponents: Array<{
    label: string;
    weight: number;
    score: number;
  }> = [];

  if (focusMinutes30d > 0 || effectiveDays30d >= 3) {
    const consistencyScore = Math.min(
      100,
      Math.round(
        (activeDays14d / Math.min(14, effectiveDays30d)) * 100,
      ),
    );
    momentumComponents.push({
      label: "Consistency",
      weight: 35,
      score: consistencyScore,
    });
  }

  if (homeworkCompletionRate !== null) {
    momentumComponents.push({
      label: "Homework",
      weight: 35,
      score: homeworkCompletionRate,
    });
  }

  if (avgTestReadiness !== null) {
    momentumComponents.push({
      label: "Tests",
      weight: 30,
      score: avgTestReadiness,
    });
  }

  const activeWeightSum = momentumComponents.reduce(
    (sum, item) => sum + item.weight,
    0,
  );
  const momentumScore: number | null =
    activeWeightSum > 0
      ? Math.round(
          momentumComponents.reduce(
            (sum, item) => sum + item.score * item.weight,
            0,
          ) / activeWeightSum,
        )
      : null;

  const momentumLabel =
    momentumScore === null
      ? "Baseline Pending"
      : momentumScore >= 75
        ? "High Momentum"
        : momentumScore >= 50
          ? "Steady Rhythm"
          : "Needs Intervention";

  const momentumWeightsSummary =
    momentumComponents.length > 0
      ? momentumComponents
          .map(
            (c) =>
              `${Math.round((c.weight / activeWeightSum) * 100)}% ${c.label}`,
          )
          .join(" • ")
      : "Awaiting focus or task activity";

  // Chronological Test Trajectory Series
  const testReadinessSeries: StudentTestSeriesPoint[] = [...testHistory]
    .sort((a, b) => {
      const aDate = a.examDate ?? a.createdAt.slice(0, 10);
      const bDate = b.examDate ?? b.createdAt.slice(0, 10);
      if (aDate !== bDate) return aDate.localeCompare(bDate);
      return a.createdAt.localeCompare(b.createdAt);
    })
    .map((t) => ({
      id: t.broadcastId,
      broadcastId: t.broadcastId,
      title: t.title,
      subjectName: t.subjectName,
      examDate: t.examDate,
      readinessPercent: t.readinessPercent,
      chaptersDone: t.chaptersDone,
      chaptersTotal: t.chaptersTotal,
      chapters: t.chapters,
    }));

  // Subject Effort vs. Exam Readiness Cross-Matrix
  const examStatsBySubject = new Map<
    string,
    {
      subjectName: string;
      readinessSum: number;
      testCount: number;
      chaptersDone: number;
      chaptersTotal: number;
    }
  >();

  for (const t of testHistory) {
    const key = t.subjectName.trim().toLowerCase();
    const prev = examStatsBySubject.get(key) ?? {
      subjectName: t.subjectName,
      readinessSum: 0,
      testCount: 0,
      chaptersDone: 0,
      chaptersTotal: 0,
    };
    prev.readinessSum += t.readinessPercent;
    prev.testCount += 1;
    prev.chaptersDone += t.chaptersDone;
    prev.chaptersTotal += t.chaptersTotal;
    examStatsBySubject.set(key, prev);
  }

  const allMatrixKeys = new Set<string>([
    ...Array.from(subjectMinutes30dMap.keys()),
    ...Array.from(examStatsBySubject.keys()),
  ]);

  const subjectMatrix: StudentSubjectMatrixItem[] = Array.from(allMatrixKeys)
    .map((key) => {
      const study = subjectMinutes30dMap.get(key);
      const exam = examStatsBySubject.get(key);
      const minutes30d = study?.minutes ?? 0;
      const testReadiness =
        exam && exam.testCount > 0
          ? Math.round(exam.readinessSum / exam.testCount)
          : null;

      let status: SubjectMatrixStatus = "steady";
      if (minutes30d < 90 && testReadiness !== null && testReadiness < 50) {
        status = "blind_spot";
      } else if (
        minutes30d < 60 &&
        testReadiness !== null &&
        testReadiness >= 75
      ) {
        status = "surface_ticking";
      } else if (
        minutes30d >= 180 &&
        (testReadiness === null || testReadiness >= 70)
      ) {
        status = "stronghold";
      } else if (
        minutes30d >= 180 &&
        testReadiness !== null &&
        testReadiness < 50
      ) {
        status = "needs_practice";
      }

      return {
        subjectName: study?.subjectName ?? exam?.subjectName ?? "General",
        color: study?.color ?? "violet",
        minutes30d,
        testReadiness,
        testCount: exam?.testCount ?? 0,
        chaptersDone: exam?.chaptersDone ?? 0,
        chaptersTotal: exam?.chaptersTotal ?? 0,
        status,
      };
    })
    .sort((a, b) => {
      const rank: Record<SubjectMatrixStatus, number> = {
        blind_spot: 0,
        surface_ticking: 1,
        needs_practice: 2,
        stronghold: 3,
        steady: 4,
      };
      if (rank[a.status] !== rank[b.status]) {
        return rank[a.status] - rank[b.status];
      }
      return b.minutes30d - a.minutes30d;
    });

  // Rule-Based Teacher Action Brief
  const studentDisplayName = formatPersonName(prof?.full_name);
  const strongholdSub = subjectMatrix.find((s) => s.status === "stronghold");
  const topFocusSub = subjectFocus30d[0];
  const deepRatioPct =
    totalSessions30d > 0
      ? Math.round((deepWorkCount / totalSessions30d) * 100)
      : 0;

  let strength =
    "Profile connected & ready to accumulate self-study and assessment telemetry.";
  if (currentStreakDays >= 5) {
    strength = `Maintained an active ${currentStreakDays}-day IST study streak (>=15m/day).`;
  } else if (strongholdSub) {
    strength = `Stronghold in ${strongholdSub.subjectName} (${Math.round(strongholdSub.minutes30d / 60)}h focus${strongholdSub.testReadiness !== null ? ` • ${strongholdSub.testReadiness}% test readiness` : ""}).`;
  } else if (totalSessions30d >= 4 && deepRatioPct >= 40) {
    strength = `${deepRatioPct}% of 30d sessions are deep-work blocks (50m+ uninterrupted, longest ${longestSessionMinutes}m).`;
  } else if (
    homeworkCompletionRate !== null &&
    homeworkCompletionRate >= 80 &&
    totalHomeworkCount > 0
  ) {
    strength = `High homework discipline (${homeworkCompletionRate}% completed across ${totalHomeworkCount} assignments).`;
  } else if (topFocusSub && focusMinutes30d > 0) {
    strength = `Primary study effort concentrated in ${topFocusSub.subjectName} (${Math.round(topFocusSub.minutes / 60)}h over past 30d).`;
  }

  const blindSpotSub = subjectMatrix.find((s) => s.status === "blind_spot");
  const surfaceSub = subjectMatrix.find((s) => s.status === "surface_ticking");
  const needsPracticeSub = subjectMatrix.find(
    (s) => s.status === "needs_practice",
  );
  const nextPendingHw = actionableHomework.find((h) => h.status === "pending");

  let bottleneck = "No critical risks detected across focus, homework, or tests.";
  let hasCriticalRisk = false;
  let suggestedAction = {
    label: "Assign Targeted Practice",
    defaultSubject:
      (Array.isArray(instRow.subjects) && instRow.subjects[0]) ||
      batches[0]?.subjectName ||
      topFocusSub?.subjectName ||
      "Physics",
    defaultTitle: "Focused Practice Drill (45 mins)",
  };

  if (blindSpotSub) {
    hasCriticalRisk = true;
    bottleneck = `Blind spot in ${blindSpotSub.subjectName}: only ${blindSpotSub.minutes30d}m logged in 30d alongside ${blindSpotSub.testReadiness ?? 0}% syllabus readiness.`;
    suggestedAction = {
      label: `Assign ${blindSpotSub.subjectName} Foundation Drill`,
      defaultSubject: blindSpotSub.subjectName,
      defaultTitle: `${blindSpotSub.subjectName} Core Concept & PYQ Drill`,
    };
  } else if (surfaceSub) {
    hasCriticalRisk = true;
    bottleneck = `Surface ticking warning in ${surfaceSub.subjectName}: syllabus checked to ${surfaceSub.testReadiness}% with only ${surfaceSub.minutes30d}m Focus hours logged.`;
    suggestedAction = {
      label: `Assign ${surfaceSub.subjectName} Timed Test Prep`,
      defaultSubject: surfaceSub.subjectName,
      defaultTitle: `${surfaceSub.subjectName} Timed Problem Set (50m)`,
    };
  } else if (pendingHomeworkCount > 0 && nextPendingHw) {
    hasCriticalRisk = true;
    bottleneck = `${pendingHomeworkCount} pending coaching assignment${pendingHomeworkCount === 1 ? "" : "s"} (including "${nextPendingHw.title}").`;
    suggestedAction = {
      label: `Assign ${nextPendingHw.subjectName} Catch-Up`,
      defaultSubject: nextPendingHw.subjectName,
      defaultTitle: `${nextPendingHw.subjectName} Catch-Up Revision Sheet`,
    };
  } else if (focusMinutes7d < 60 && effectiveDays30d >= 3) {
    hasCriticalRisk = true;
    bottleneck = `Low self-study volume over the last 7 days (${focusMinutes7d}m total).`;
    const sub = batches[0]?.subjectName ?? topFocusSub?.subjectName ?? "Core Subject";
    suggestedAction = {
      label: "Assign 30m Restart Habit",
      defaultSubject: sub,
      defaultTitle: `${sub} 30-Min Concept Recall Sprint`,
    };
  } else if (needsPracticeSub) {
    hasCriticalRisk = true;
    bottleneck = `Practice conversion gap in ${needsPracticeSub.subjectName}: ${Math.round(needsPracticeSub.minutes30d / 60)}h invested yet test readiness is ${needsPracticeSub.testReadiness}%.`;
    suggestedAction = {
      label: `Assign ${needsPracticeSub.subjectName} Chapter Revision`,
      defaultSubject: needsPracticeSub.subjectName,
      defaultTitle: `${needsPracticeSub.subjectName} Weak Chapter Checklist Target`,
    };
  }

  return {
    institute: {
      id: instRow.id,
      name: instRow.name,
      subjects: Array.isArray(instRow.subjects) ? instRow.subjects : [],
    },
    student: {
      studentId: cleanStudentId,
      fullName: studentDisplayName,
      className: prof?.class_name ?? null,
      schoolName: prof?.school_name ?? null,
      streamOrBoard: prof?.stream_or_board ?? null,
      bio: prof?.bio ?? null,
      avatarColor: normalizeSubjectColor(prof?.avatar_color),
      rollNo: membership.roll_no ?? null,
      connectedVia: membership.connected_via ?? "sync_key",
      joinedAt: membership.joined_at,
      profileCreatedAt: prof?.created_at ?? null,
      dailyGoalHours,
      daysSinceJoined,
      effectiveDays30d,
      effectiveDays90d,
    },
    batches,
    metrics: {
      focusMinutes7d,
      focusMinutes30d,
      focusMinutes90d,
      totalSessions30d,
      avgSessionMinutes30d,
      activeDays14d,
      activeDays30d,
      activeDays90d,
      currentStreakDays,
      longestStreak90d,
      totalHomeworkCount,
      completedHomeworkCount,
      pendingHomeworkCount,
      homeworkCompletionRate,
      avgTestReadiness,
      testCount: testHistory.length,
      momentumScore,
      momentumLabel,
      momentumWeightsSummary,
    },
    peerBenchmark: {
      hasPeers: peerCount > 1,
      peerCount,
      peerScopeLabel,
      batchAvgFocusMinutes7d,
      deltaMinutes7d: peerCount > 1 ? focusMinutes7d - batchAvgFocusMinutes7d : 0,
    },
    dailyTrend30d,
    subjectFocus30d,
    subjectMatrix,
    weekdayBreakdown30d: weekdayAccum,
    weekdayVsWeekendShare: {
      weekdayMinutes,
      weekendMinutes,
      weekdayPct,
      weekendPct,
    },
    timeSlotBreakdown30d,
    chronotypeLabel,
    sessionQuality30d: {
      totalSessions: totalSessions30d,
      avgSessionMinutes: avgSessionMinutes30d,
      longestSessionMinutes,
      fragmentedCount,
      pomodoroCount,
      deepWorkCount,
    },
    testReadinessSeries,
    diagnosticInsights: {
      strength,
      bottleneck,
      hasCriticalRisk,
      suggestedAction,
    },
    heatmap90d,
    homeworkHistory,
    testHistory,
  };
}
