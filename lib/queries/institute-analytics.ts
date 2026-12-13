import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  addDaysToDateKey,
  getDateKeyInTimeZone,
  getStartOfDayUTCISO,
  getZonedDateParts,
} from "@/lib/date-utils";
import { getInstituteRequestTimeZone } from "@/lib/timezone-server";
import {
  fetchAllPaged,
  fetchByIdChunks,
  normalizeSubjectColor,
  sanitizeDaysArray,
} from "@/lib/institute/sync-helpers";
import type { SubjectColor } from "@/types";

export interface BatchPerformanceItem {
  batchId: string;
  batchName: string;
  subjectName: string;
  color: SubjectColor;
  studentCount: number;
  avgWeeklyFocusHours: number;
  homeworkCompletionRate: number | null;
  avgTestReadiness: number | null;
}

export interface InstituteSubjectFocusItem {
  normalizedKey: string;
  subjectName: string;
  color: SubjectColor;
  minutes: number;
  hours: number;
  percentage: number;
  isNeedsFocus: boolean;
}

export interface StudentLeaderboardRow {
  rank: number;
  studentId: string;
  fullName: string;
  rollNo: string | null;
  className: string | null;
  avatarColor: SubjectColor;
  batchIds: string[];
  focusMinutes7d: number;
  focusMinutes30d: number;
  homeworkRate: number | null;
  homeworkDoneCount: number;
  homeworkTotalCount: number;
  homeworkPendingCount: number;
  homeworkOverdueCount: number;
  avgReadiness: number | null;
  testCount: number;
  testReadinessSum: number;
  subjectMinutes30d: Record<string, number>;
}

export interface AnalyticsBatchMeta {
  id: string;
  name: string;
  subjectName: string;
  color: SubjectColor;
  enrolledStudentIds: string[];
}

export interface AnalyticsSubjectMeta {
  normalizedKey: string;
  subjectName: string;
  color: SubjectColor;
}

export interface InstituteAnalyticsData {
  institute: {
    id: string;
    name: string;
    coachingType: string;
  };
  kpis: {
    totalFocusHours30d: number;
    activeLearners7dCount: number;
    totalStudentsCount: number;
    activeLearnerRatioPercent: number;
    overallHomeworkRate: number | null;
    overallTestReadiness: number | null;
  };
  batches: AnalyticsBatchMeta[];
  subjectCatalog: AnalyticsSubjectMeta[];
  batchComparison: BatchPerformanceItem[];
  subjectDistribution: InstituteSubjectFocusItem[];
  lowestStudiedSubjectName: string | null;
  leaderboard: StudentLeaderboardRow[];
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

export async function getInstituteAnalyticsData(): Promise<InstituteAnalyticsData | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const admin = createAdminClient();
  const { data: instRow } = await admin
    .from("institutes")
    .select("id, name, coaching_type")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!instRow) return null;

  const [activeLinks, batchRows, broadcastRows, { data: teacherProfile }] =
    await Promise.all([
      fetchAllPaged((from, to) =>
        admin
          .from("institute_students")
          .select("student_id, roll_no")
          .eq("institute_id", instRow.id)
          .eq("status", "active")
          .range(from, to),
      ),
      fetchAllPaged((from, to) =>
        admin
          .from("institute_batches")
          .select("id, name, subject_name, color")
          .eq("institute_id", instRow.id)
          .order("created_at", { ascending: false })
          .range(from, to),
      ),
      fetchAllPaged((from, to) =>
        admin
          .from("institute_broadcasts")
          .select("id, batch_id, type, due_date, repeat_days")
          .eq("institute_id", instRow.id)
          .range(from, to),
      ),
      admin
        .from("profiles")
        .select("timezone")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

  const analyticsTz = await getInstituteRequestTimeZone(
    teacherProfile?.timezone,
  );
  const nowParts = getZonedDateParts(new Date(), analyticsTz);
  const todayKey = nowParts.dateKey;
  const todayMondayIdx = nowParts.mondayIndex;
  const cutoff30Key = addDaysToDateKey(todayKey, -29);
  const cutoff7Key = addDaysToDateKey(todayKey, -6);
  const start30UtcIso = getStartOfDayUTCISO(cutoff30Key, analyticsTz);

  const activeStudentIds = Array.from(
    new Set(activeLinks.map((s) => String(s.student_id))),
  );
  const batchIds = batchRows.map((b) => String(b.id));
  const broadcastIds = broadcastRows.map((b) => String(b.id));

  const [profileRows, enrollmentRows, sessionRows, subjectRows, linkRows] =
    await Promise.all([
      fetchByIdChunks(activeStudentIds, (chunk, from, to) =>
        admin
          .from("profiles")
          .select("id, full_name, class_name, avatar_color")
          .in("id", chunk)
          .range(from, to),
      ),
      fetchByIdChunks(batchIds, (chunk, from, to) =>
        admin
          .from("batch_enrollments")
          .select("batch_id, student_id")
          .in("batch_id", chunk)
          .range(from, to),
      ),
      fetchByIdChunks(activeStudentIds, (chunk, from, to) =>
        admin
          .from("study_sessions")
          .select("id, user_id, subject_id, duration_minutes, started_at")
          .in("user_id", chunk)
          .gte("started_at", start30UtcIso)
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
                "broadcast_id, student_id, linked_task_id, linked_exam_id, status, readiness_percent",
              )
              .in("broadcast_id", chunk)
              .range(from, to),
          )
        : Promise.resolve([]),
    ]);

  const broadcastMetaMap = new Map(
    broadcastRows.map((b) => [String(b.id), b]),
  );

  const routineTaskIds = Array.from(
    new Set(
      linkRows
        .filter(
          (l) => broadcastMetaMap.get(String(l.broadcast_id))?.type === "routine",
        )
        .map((l) => l.linked_task_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );
  const linkedExamIds = Array.from(
    new Set(
      linkRows
        .filter(
          (l) => broadcastMetaMap.get(String(l.broadcast_id))?.type === "test",
        )
        .map((l) => l.linked_exam_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );

  const [liveRoutineTasks, liveExams] = await Promise.all([
    fetchByIdChunks(routineTaskIds, (chunk, from, to) =>
      admin
        .from("tasks")
        .select("id, last_completed_date")
        .not("broadcast_id", "is", null)
        .in("id", chunk)
        .range(from, to),
    ),
    fetchByIdChunks(linkedExamIds, (chunk, from, to) =>
      admin
        .from("exams")
        .select("id, readiness_percent")
        .not("broadcast_id", "is", null)
        .in("id", chunk)
        .range(from, to),
    ),
  ]);

  const liveRoutineDateMap = new Map(
    liveRoutineTasks.map((t) => [String(t.id), t.last_completed_date]),
  );
  const liveExamReadinessMap = new Map(
    liveExams.map((e) => [String(e.id), Number(e.readiness_percent)]),
  );

  const subjectMap = new Map<string, { name: string; color: SubjectColor }>();
  for (const s of subjectRows) {
    subjectMap.set(String(s.id), {
      name: String(s.name ?? "General Study").trim() || "General Study",
      color: normalizeSubjectColor(s.color),
    });
  }

  // Per-student & per-subject accumulators
  const studentFocus7d = new Map<string, number>();
  const studentFocus30d = new Map<string, number>();
  const studentSubjectMinutes = new Map<string, Map<string, number>>();
  const subjectAggMap = new Map<
    string,
    { subjectName: string; color: SubjectColor; minutes: number }
  >();

  let totalMinutes30d = 0;

  for (const session of sessionRows) {
    const mins = Number(session.duration_minutes) || 0;
    if (mins <= 0) continue;

    const startedAt = new Date(session.started_at);
    if (Number.isNaN(startedAt.getTime())) continue;

    const dateKey = getDateKeyInTimeZone(startedAt, analyticsTz);
    if (dateKey < cutoff30Key || dateKey > todayKey) continue;

    const uid = String(session.user_id);
    totalMinutes30d += mins;
    studentFocus30d.set(uid, (studentFocus30d.get(uid) ?? 0) + mins);

    if (dateKey >= cutoff7Key) {
      studentFocus7d.set(uid, (studentFocus7d.get(uid) ?? 0) + mins);
    }

    const subInfo = session.subject_id
      ? subjectMap.get(String(session.subject_id))
      : undefined;
    const rawName = subInfo?.name ?? "General Study";
    const normalizedKey = rawName.trim().toLowerCase();
    const displayTitle = toTitleCase(rawName);
    const subColor: SubjectColor = subInfo?.color ?? "violet";

    const prev = subjectAggMap.get(normalizedKey);
    if (prev) {
      prev.minutes += mins;
    } else {
      subjectAggMap.set(normalizedKey, {
        subjectName: displayTitle,
        color: subColor,
        minutes: mins,
      });
    }

    let userSubMap = studentSubjectMinutes.get(uid);
    if (!userSubMap) {
      userSubMap = new Map<string, number>();
      studentSubjectMinutes.set(uid, userSubMap);
    }
    userSubMap.set(normalizedKey, (userSubMap.get(normalizedKey) ?? 0) + mins);
  }

  const studentHwMap = new Map<
    string,
    { done: number; total: number; overdue: number }
  >();
  const studentTestMap = new Map<string, { sum: number; count: number }>();

  let instHwDone = 0;
  let instHwTotal = 0;
  let instTestSum = 0;
  let instTestCount = 0;

  const activeSet = new Set(activeStudentIds);

  for (const link of linkRows) {
    const sid = String(link.student_id);
    if (!activeSet.has(sid)) continue;
    const meta = broadcastMetaMap.get(String(link.broadcast_id));
    if (!meta) continue;

    if (meta.type === "homework" || meta.type === "routine") {
      const routineDays =
        Array.isArray(meta.repeat_days) && meta.repeat_days.length > 0
          ? sanitizeDaysArray(meta.repeat_days, [])
          : [0, 1, 2, 3, 4, 5, 6];
      const isRoutineScheduledToday =
        meta.type !== "routine" || routineDays.includes(todayMondayIdx);

      const isDone =
        meta.type === "routine" && link.linked_task_id
          ? liveRoutineDateMap.get(String(link.linked_task_id)) === todayKey
          : link.status === "completed";

      if (meta.type === "routine" && !isRoutineScheduledToday && !isDone) {
        continue;
      }

      const isOverdue =
        !isDone &&
        meta.type === "homework" &&
        Boolean(meta.due_date) &&
        String(meta.due_date) < todayKey;

      instHwTotal += 1;
      if (isDone) instHwDone += 1;

      const prev = studentHwMap.get(sid) ?? { done: 0, total: 0, overdue: 0 };
      prev.total += 1;
      if (isDone) prev.done += 1;
      if (isOverdue) prev.overdue += 1;
      studentHwMap.set(sid, prev);
    } else if (meta.type === "test") {
      const liveVal = link.linked_exam_id
        ? liveExamReadinessMap.get(String(link.linked_exam_id))
        : undefined;
      const readiness = Math.max(
        0,
        Math.min(
          100,
          Math.round(liveVal ?? Number(link.readiness_percent ?? 0)),
        ),
      );

      instTestSum += readiness;
      instTestCount += 1;

      const prev = studentTestMap.get(sid) ?? { sum: 0, count: 0 };
      prev.sum += readiness;
      prev.count += 1;
      studentTestMap.set(sid, prev);
    }
  }

  const studentsByBatch = new Map<string, string[]>();
  const batchesByStudent = new Map<string, string[]>();

  for (const en of enrollmentRows) {
    const sid = String(en.student_id);
    if (!activeSet.has(sid)) continue;
    const bid = String(en.batch_id);

    const list = studentsByBatch.get(bid) ?? [];
    if (!list.includes(sid)) {
      list.push(sid);
      studentsByBatch.set(bid, list);
    }

    const sBatches = batchesByStudent.get(sid) ?? [];
    if (!sBatches.includes(bid)) {
      sBatches.push(bid);
      batchesByStudent.set(sid, sBatches);
    }
  }

  const batches: AnalyticsBatchMeta[] = batchRows.map((b) => {
    const bid = String(b.id);
    return {
      id: bid,
      name: b.name,
      subjectName: b.subject_name,
      color: normalizeSubjectColor(b.color),
      enrolledStudentIds: studentsByBatch.get(bid) ?? [],
    };
  });

  const batchComparison: BatchPerformanceItem[] = batchRows.map((b) => {
    const bid = String(b.id);
    const enrolled = studentsByBatch.get(bid) ?? [];
    const studentCount = enrolled.length;

    let batchFocus7d = 0;
    let batchHwDone = 0;
    let batchHwTotal = 0;
    let batchTestSum = 0;
    let batchTestCount = 0;

    for (const sid of enrolled) {
      batchFocus7d += studentFocus7d.get(sid) ?? 0;
      const hw = studentHwMap.get(sid);
      if (hw) {
        batchHwDone += hw.done;
        batchHwTotal += hw.total;
      }
      const tst = studentTestMap.get(sid);
      if (tst) {
        batchTestSum += tst.sum;
        batchTestCount += tst.count;
      }
    }

    return {
      batchId: bid,
      batchName: b.name,
      subjectName: b.subject_name,
      color: normalizeSubjectColor(b.color),
      studentCount,
      avgWeeklyFocusHours:
        studentCount > 0
          ? Number((batchFocus7d / 60 / studentCount).toFixed(1))
          : 0,
      homeworkCompletionRate:
        batchHwTotal > 0 ? Math.round((batchHwDone / batchHwTotal) * 100) : null,
      avgTestReadiness:
        batchTestCount > 0 ? Math.round(batchTestSum / batchTestCount) : null,
    };
  });

  // Subject Catalog (all studied subjects + batch subjects)
  const catalogMap = new Map<string, AnalyticsSubjectMeta>();
  for (const [normalizedKey, val] of subjectAggMap.entries()) {
    catalogMap.set(normalizedKey, {
      normalizedKey,
      subjectName: val.subjectName,
      color: val.color,
    });
  }
  for (const b of batchRows) {
    const raw = String(b.subject_name ?? "").trim();
    if (!raw) continue;
    const key = raw.toLowerCase();
    if (!catalogMap.has(key)) {
      catalogMap.set(key, {
        normalizedKey: key,
        subjectName: toTitleCase(raw),
        color: normalizeSubjectColor(b.color),
      });
    }
  }
  const subjectCatalog = Array.from(catalogMap.values());

  // Subject Focus Distribution (sorted descending) & Neglect Detector
  const sortedSubjects = Array.from(subjectAggMap.entries())
    .map(([normalizedKey, val]) => ({
      normalizedKey,
      subjectName: val.subjectName,
      color: val.color,
      minutes: val.minutes,
      hours: Number((val.minutes / 60).toFixed(1)),
      percentage:
        totalMinutes30d > 0
          ? Math.round((val.minutes / totalMinutes30d) * 100)
          : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const academicSubjects = sortedSubjects.filter(
    (s) => s.normalizedKey !== "general study",
  );
  const lowestCandidate =
    academicSubjects.length > 0
      ? academicSubjects[academicSubjects.length - 1]
      : sortedSubjects[sortedSubjects.length - 1];
  const lowestStudiedSubjectName =
    sortedSubjects.length > 1 && lowestCandidate
      ? lowestCandidate.subjectName
      : null;

  const subjectDistribution: InstituteSubjectFocusItem[] = sortedSubjects.map(
    (item) => ({
      ...item,
      isNeedsFocus:
        lowestStudiedSubjectName !== null &&
        item.subjectName === lowestStudiedSubjectName,
    }),
  );

  // Leaderboard Ranking (7d Focus desc -> Homework % desc -> 30d Focus desc)
  const profileMap = new Map(profileRows.map((p) => [String(p.id), p]));

  const rawLeaderboard = activeLinks.map((link) => {
    const sid = String(link.student_id);
    const prof = profileMap.get(sid);
    const f7 = studentFocus7d.get(sid) ?? 0;
    const f30 = studentFocus30d.get(sid) ?? 0;
    const hw = studentHwMap.get(sid);
    const hwDone = hw?.done ?? 0;
    const hwTotal = hw?.total ?? 0;
    const hwOverdue = hw?.overdue ?? 0;
    const hwPending = Math.max(0, hwTotal - hwDone);
    const hwRate = hwTotal > 0 ? Math.round((hwDone / hwTotal) * 100) : null;

    const tst = studentTestMap.get(sid);
    const testCount = tst?.count ?? 0;
    const testReadinessSum = tst?.sum ?? 0;
    const avgReadiness =
      testCount > 0 ? Math.round(testReadinessSum / testCount) : null;

    const subRecord: Record<string, number> = {};
    const userSubMap = studentSubjectMinutes.get(sid);
    if (userSubMap) {
      for (const [k, v] of userSubMap.entries()) {
        subRecord[k] = v;
      }
    }

    return {
      studentId: sid,
      fullName: prof?.full_name?.trim() || "Student",
      rollNo: link.roll_no ?? null,
      className: prof?.class_name ?? null,
      avatarColor: normalizeSubjectColor(prof?.avatar_color),
      batchIds: batchesByStudent.get(sid) ?? [],
      focusMinutes7d: f7,
      focusMinutes30d: f30,
      homeworkRate: hwRate,
      homeworkDoneCount: hwDone,
      homeworkTotalCount: hwTotal,
      homeworkPendingCount: hwPending,
      homeworkOverdueCount: hwOverdue,
      avgReadiness,
      testCount,
      testReadinessSum,
      subjectMinutes30d: subRecord,
    };
  });

  rawLeaderboard.sort((a, b) => {
    if (b.focusMinutes7d !== a.focusMinutes7d) {
      return b.focusMinutes7d - a.focusMinutes7d;
    }
    if ((b.homeworkRate ?? -1) !== (a.homeworkRate ?? -1)) {
      return (b.homeworkRate ?? -1) - (a.homeworkRate ?? -1);
    }
    if (b.focusMinutes30d !== a.focusMinutes30d) {
      return b.focusMinutes30d - a.focusMinutes30d;
    }
    return a.fullName.localeCompare(b.fullName);
  });

  const leaderboard: StudentLeaderboardRow[] = rawLeaderboard.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));

  const activeLearners7dCount = activeStudentIds.filter(
    (id) => (studentFocus7d.get(id) ?? 0) > 0,
  ).length;
  const totalStudentsCount = activeStudentIds.length;

  return {
    institute: {
      id: instRow.id,
      name: instRow.name,
      coachingType: instRow.coaching_type ?? "Coaching Institute",
    },
    kpis: {
      totalFocusHours30d: Number((totalMinutes30d / 60).toFixed(1)),
      activeLearners7dCount,
      totalStudentsCount,
      activeLearnerRatioPercent:
        totalStudentsCount > 0
          ? Math.round((activeLearners7dCount / totalStudentsCount) * 100)
          : 0,
      overallHomeworkRate:
        instHwTotal > 0 ? Math.round((instHwDone / instHwTotal) * 100) : null,
      overallTestReadiness:
        instTestCount > 0 ? Math.round(instTestSum / instTestCount) : null,
    },
    batches,
    subjectCatalog,
    batchComparison,
    subjectDistribution,
    lowestStudiedSubjectName,
    leaderboard,
  };
}