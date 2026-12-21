import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getInstituteRequestTimeZone } from "@/lib/timezone-server";
import {
  getDateKeyInTimeZone,
  getDaysDifferenceFromKeys,
  getZonedDateParts,
} from "@/lib/date-utils";
import {
  fetchAllPaged,
  fetchByIdChunks,
  normalizeSubjectColor,
  parseExamSyllabusPayload,
  sanitizeDaysArray,
  type BroadcastTargetMode,
  type ExamChapterState,
} from "@/lib/institute/sync-helpers";
import type { SubjectColor, TaskPriority } from "@/types";

export interface BroadcastOptionBatch {
  id: string;
  name: string;
  subjectName: string;
  color: SubjectColor;
  enrolledStudentIds: string[];
}

export interface BroadcastOptionStudent {
  studentId: string;
  fullName: string;
  rollNo: string | null;
  className: string | null;
  avatarColor: SubjectColor;
}

export interface BroadcastStudentStatusItem {
  studentId: string;
  fullName: string;
  rollNo: string | null;
  className: string | null;
  status: "pending" | "completed";
  completedAt: string | null;
}

export interface HomeworkBroadcastItem {
  id: string;
  type: "homework" | "routine";
  title: string;
  description: string | null;
  subjectName: string;
  priority: TaskPriority;
  dueDate: string | null;
  repeatDays: number[] | null;
  targetMode: BroadcastTargetMode;
  batchId: string | null;
  batchName: string | null;
  createdAt: string;
  totalCount: number;
  completedCount: number;
  pendingCount: number;
  completedStudents: BroadcastStudentStatusItem[];
  pendingStudents: BroadcastStudentStatusItem[];
}

export interface InstituteHomeworkData {
  institute: {
    id: string;
    name: string;
    subjects: string[];
  };
  batches: BroadcastOptionBatch[];
  students: BroadcastOptionStudent[];
  broadcasts: HomeworkBroadcastItem[];
  kpis: {
    totalBroadcasts: number;
    overallSubmissionRate: number;
    pendingSubmissions: number;
  };
}

export interface WeakChapterSummary {
  id: string;
  title: string;
  completedStudents: number;
  totalStudents: number;
  completionPercent: number;
}

export interface TestStudentReadinessItem {
  studentId: string;
  fullName: string;
  rollNo: string | null;
  className: string | null;
  readinessPercent: number;
  completedChapters: number;
  totalChapters: number;
}

export interface InstituteTestBroadcastItem {
  id: string;
  title: string;
  subjectName: string;
  examDate: string | null;
  startTime: string | null;
  room: string | null;
  daysLeft: number | null;
  targetMode: BroadcastTargetMode;
  batchId: string | null;
  batchName: string | null;
  createdAt: string;
  chapters: Array<{ id: string; title: string }>;
  averageReadiness: number;
  lowReadinessCount: number;
  totalTargeted: number;
  weakestChapters: WeakChapterSummary[];
  studentReadiness: TestStudentReadinessItem[];
}

export interface InstituteExamsData {
  institute: {
    id: string;
    name: string;
    subjects: string[];
  };
  batches: BroadcastOptionBatch[];
  students: BroadcastOptionStudent[];
  tests: InstituteTestBroadcastItem[];
  kpis: {
    totalTests: number;
    averageReadiness: number;
    studentsBelow50: number;
  };
}

interface InstituteActorRoster {
  institute: {
    id: string;
    name: string;
    subjects: string[];
  };
  effectiveTz: string;
  todayKey: string;
  todayMondayIdx: number;
  batches: BroadcastOptionBatch[];
  batchNameMap: Map<string, string>;
  students: BroadcastOptionStudent[];
  studentMap: Map<string, BroadcastOptionStudent>;
  activeStudentSet: Set<string>;
}

async function loadInstituteActorAndRoster(): Promise<InstituteActorRoster | null> {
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

  const [{ data: teacherProfile }, batchRows, activeLinks] = await Promise.all([
    admin
      .from("profiles")
      .select("timezone")
      .eq("id", user.id)
      .maybeSingle(),
    fetchAllPaged<{
      id: string;
      name: string;
      subject_name: string;
      color: string | null;
    }>((from, to) =>
      admin
        .from("institute_batches")
        .select("id, name, subject_name, color")
        .eq("institute_id", instRow.id)
        .order("created_at", { ascending: false })
        .range(from, to),
    ),
    fetchAllPaged<{ student_id: string; roll_no: string | null }>((from, to) =>
      admin
        .from("institute_students")
        .select("student_id, roll_no")
        .eq("institute_id", instRow.id)
        .eq("status", "active")
        .order("joined_at", { ascending: false })
        .range(from, to),
    ),
  ]);

  const safeTz = await getInstituteRequestTimeZone(teacherProfile?.timezone);
  const zonedNow = getZonedDateParts(new Date(), safeTz);
  const todayKey = zonedNow.dateKey;
  const todayMondayIdx = zonedNow.mondayIndex;

  const studentIds = activeLinks.map((s) => String(s.student_id));
  const activeStudentSet = new Set(studentIds);
  const batchIds = batchRows.map((b) => String(b.id));

  const [profileRows, enrollmentRows] = await Promise.all([
    fetchByIdChunks<{
      id: string;
      full_name: string | null;
      class_name: string | null;
      avatar_color: string | null;
    }>(studentIds, (chunk, from, to) =>
      admin
        .from("profiles")
        .select("id, full_name, class_name, avatar_color")
        .in("id", chunk)
        .range(from, to),
    ),
    fetchByIdChunks<{ batch_id: string; student_id: string }>(
      batchIds,
      (chunk, from, to) =>
        admin
          .from("batch_enrollments")
          .select("batch_id, student_id")
          .in("batch_id", chunk)
          .range(from, to),
    ),
  ]);

  const profileMap = new Map(profileRows.map((p) => [p.id, p]));
  const students: BroadcastOptionStudent[] = activeLinks.map((link) => {
    const prof = profileMap.get(link.student_id);
    return {
      studentId: String(link.student_id),
      fullName: prof?.full_name?.trim() || "Student",
      rollNo: link.roll_no ?? null,
      className: prof?.class_name ?? null,
      avatarColor: normalizeSubjectColor(prof?.avatar_color),
    };
  });

  const studentMap = new Map(students.map((s) => [s.studentId, s]));

  const enrolledByBatch = new Map<string, string[]>();
  for (const en of enrollmentRows) {
    const sid = String(en.student_id);
    if (!activeStudentSet.has(sid)) continue;
    const bid = String(en.batch_id);
    const list = enrolledByBatch.get(bid) ?? [];
    if (!list.includes(sid)) {
      list.push(sid);
      enrolledByBatch.set(bid, list);
    }
  }

  const batches: BroadcastOptionBatch[] = batchRows.map((b) => ({
    id: String(b.id),
    name: b.name,
    subjectName: b.subject_name,
    color: normalizeSubjectColor(b.color),
    enrolledStudentIds: enrolledByBatch.get(String(b.id)) ?? [],
  }));

  const batchNameMap = new Map(batches.map((b) => [b.id, b.name]));

  return {
    institute: {
      id: instRow.id,
      name: instRow.name,
      subjects: Array.isArray(instRow.subjects) ? instRow.subjects : [],
    },
    effectiveTz: safeTz,
    todayKey,
    todayMondayIdx,
    batches,
    batchNameMap,
    students,
    studentMap,
    activeStudentSet,
  };
}

interface RawHomeworkBroadcastRow {
  id: string;
  batch_id: string | null;
  target_mode: string | null;
  type: string;
  title: string;
  description: string | null;
  subject_name: string | null;
  priority: string | null;
  due_date: string | null;
  repeat_days: number[] | null;
  created_at: string;
}

interface RawHomeworkLinkRow {
  id: string;
  broadcast_id: string;
  student_id: string;
  linked_task_id: string | null;
  status: string;
  completed_at: string | null;
}

interface RawLiveTaskRow {
  id: string;
  status: string;
  repeat_days: number[] | null;
  last_completed_date: string | null;
}

interface RawTestBroadcastRow {
  id: string;
  batch_id: string | null;
  target_mode: string | null;
  title: string;
  subject_name: string | null;
  exam_date: string | null;
  start_time: string | null;
  room: string | null;
  syllabus_chapters: unknown;
  created_at: string;
}

interface RawTestLinkRow {
  id: string;
  broadcast_id: string;
  student_id: string;
  linked_exam_id: string | null;
  readiness_percent: number | null;
}

interface RawLiveExamRow {
  id: string;
  user_id: string;
  broadcast_id: string | null;
  readiness_percent: number | null;
  syllabus_notes: string | null;
}

export async function getInstituteHomeworkData(): Promise<InstituteHomeworkData | null> {
  const roster = await loadInstituteActorAndRoster();
  if (!roster) return null;

  const admin = createAdminClient();
  const broadcastsList = await fetchAllPaged<RawHomeworkBroadcastRow>((from, to) =>
    admin
      .from("institute_broadcasts")
      .select(
        "id, batch_id, target_mode, type, title, description, subject_name, priority, due_date, repeat_days, created_at",
      )
      .eq("institute_id", roster.institute.id)
      .in("type", ["homework", "routine"])
      .order("created_at", { ascending: false })
      .range(from, to),
  );
  const broadcastIds = broadcastsList.map((b) => String(b.id));

  const linkRows = await fetchByIdChunks<RawHomeworkLinkRow>(
    broadcastIds,
    (chunk, from, to) =>
      admin
        .from("broadcast_student_links")
        .select(
          "id, broadcast_id, student_id, linked_task_id, status, completed_at",
        )
        .in("broadcast_id", chunk)
        .range(from, to),
  );

  const taskIds = Array.from(
    new Set(
      linkRows
        .map((l) => l.linked_task_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );

  const liveTasks = await fetchByIdChunks<RawLiveTaskRow>(
    taskIds,
    (chunk, from, to) =>
      admin
        .from("tasks")
        .select("id, status, repeat_days, last_completed_date")
        .in("id", chunk)
        .range(from, to),
  );
  const liveTaskMap = new Map<string, RawLiveTaskRow>(
    liveTasks.map((t) => [String(t.id), t]),
  );

  const linksByBroadcast = new Map<string, RawHomeworkLinkRow[]>();
  for (const link of linkRows) {
    if (!roster.activeStudentSet.has(String(link.student_id))) continue;
    const bid = String(link.broadcast_id);
    const arr = linksByBroadcast.get(bid) ?? [];
    arr.push(link);
    linksByBroadcast.set(bid, arr);
  }

  let totalTargets = 0;
  let totalCompleted = 0;
  let totalPending = 0;

  const broadcasts: HomeworkBroadcastItem[] = broadcastsList.map((b) => {
    const bId = String(b.id);
    const bType = b.type === "routine" ? "routine" : "homework";
    const parsedRepeatDays =
      bType === "routine"
        ? sanitizeDaysArray(b.repeat_days, [0, 1, 2, 3, 4, 5])
        : null;
    const isRoutineScheduledToday =
      bType !== "routine" ||
      (parsedRepeatDays ?? []).includes(roster.todayMondayIdx);

    const targetLinks = linksByBroadcast.get(bId) ?? [];

    const completedStudents: BroadcastStudentStatusItem[] = [];
    const pendingStudents: BroadcastStudentStatusItem[] = [];

    for (const link of targetLinks) {
      const sid = String(link.student_id);
      const studentInfo = roster.studentMap.get(sid);
      if (!studentInfo) continue;

      const liveTask = link.linked_task_id
        ? liveTaskMap.get(String(link.linked_task_id))
        : null;

      let isCompleted = link.status === "completed";
      if (liveTask) {
        if (bType === "routine") {
          isCompleted = liveTask.last_completed_date === roster.todayKey;
        } else {
          isCompleted = liveTask.status === "completed";
        }
      } else if (bType === "routine" && link.completed_at) {
        isCompleted =
          getDateKeyInTimeZone(
            new Date(link.completed_at),
            roster.effectiveTz,
          ) === roster.todayKey;
      }

      const item: BroadcastStudentStatusItem = {
        studentId: sid,
        fullName: studentInfo.fullName,
        rollNo: studentInfo.rollNo,
        className: studentInfo.className,
        status: isCompleted ? "completed" : "pending",
        completedAt: isCompleted ? (link.completed_at ?? null) : null,
      };

      if (isCompleted) {
        completedStudents.push(item);
      } else if (isRoutineScheduledToday) {
        pendingStudents.push(item);
      }
    }

    if (bType !== "routine" || isRoutineScheduledToday) {
      totalTargets += completedStudents.length + pendingStudents.length;
      totalCompleted += completedStudents.length;
      totalPending += pendingStudents.length;
    }

    const rawPriority = String(b.priority || "medium");
    const priority: TaskPriority =
      rawPriority === "low" || rawPriority === "high" ? rawPriority : "medium";

    const rawMode = String(b.target_mode || "all");
    const targetMode: BroadcastTargetMode =
      rawMode === "batch" || rawMode === "selected" ? rawMode : "all";

    return {
      id: bId,
      type: bType,
      title: b.title,
      description: b.description ?? null,
      subjectName: b.subject_name ?? "General",
      priority,
      dueDate: b.due_date ?? null,
      repeatDays: parsedRepeatDays,
      targetMode,
      batchId: b.batch_id ?? null,
      batchName: b.batch_id
        ? (roster.batchNameMap.get(String(b.batch_id)) ?? null)
        : null,
      createdAt: b.created_at,
      totalCount: completedStudents.length + pendingStudents.length,
      completedCount: completedStudents.length,
      pendingCount: pendingStudents.length,
      completedStudents,
      pendingStudents,
    };
  });

  const overallSubmissionRate =
    totalTargets > 0 ? Math.round((totalCompleted / totalTargets) * 100) : 100;

  return {
    institute: roster.institute,
    batches: roster.batches,
    students: roster.students,
    broadcasts,
    kpis: {
      totalBroadcasts: broadcasts.length,
      overallSubmissionRate,
      pendingSubmissions: totalPending,
    },
  };
}

function normalizeBroadcastChapters(
  raw: unknown,
): Array<{ id: string; title: string }> {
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
    .filter((x): x is { id: string; title: string } => x !== null);
}

export async function getInstituteExamsData(): Promise<InstituteExamsData | null> {
  const roster = await loadInstituteActorAndRoster();
  if (!roster) return null;

  const admin = createAdminClient();
  const testList = await fetchAllPaged<RawTestBroadcastRow>((from, to) =>
    admin
      .from("institute_broadcasts")
      .select(
        "id, batch_id, target_mode, title, subject_name, exam_date, start_time, room, syllabus_chapters, created_at",
      )
      .eq("institute_id", roster.institute.id)
      .eq("type", "test")
      .order("exam_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .range(from, to),
  );
  const testIds = testList.map((t) => String(t.id));

  const [linkRows, liveExams] = await Promise.all([
    fetchByIdChunks<RawTestLinkRow>(testIds, (chunk, from, to) =>
      admin
        .from("broadcast_student_links")
        .select(
          "id, broadcast_id, student_id, linked_exam_id, readiness_percent",
        )
        .in("broadcast_id", chunk)
        .range(from, to),
    ),
    fetchByIdChunks<RawLiveExamRow>(testIds, (chunk, from, to) =>
      admin
        .from("exams")
        .select(
          "id, user_id, broadcast_id, readiness_percent, syllabus_notes",
        )
        .in("broadcast_id", chunk)
        .range(from, to),
    ),
  ]);

  const examById = new Map<string, RawLiveExamRow>(
    liveExams.map((e) => [String(e.id), e]),
  );
  const examByBroadcastStudent = new Map<string, RawLiveExamRow>();
  for (const e of liveExams) {
    if (e.broadcast_id) {
      examByBroadcastStudent.set(`${e.broadcast_id}:${e.user_id}`, e);
    }
  }

  const linksByTest = new Map<string, RawTestLinkRow[]>();
  for (const link of linkRows) {
    if (!roster.activeStudentSet.has(String(link.student_id))) continue;
    const bid = String(link.broadcast_id);
    const arr = linksByTest.get(bid) ?? [];
    arr.push(link);
    linksByTest.set(bid, arr);
  }

  let aggregateReadinessSum = 0;
  let aggregateStudentsTotal = 0;
  let studentsBelow50 = 0;

  const tests: InstituteTestBroadcastItem[] = testList.map((t) => {
    const testId = String(t.id);
    const links = linksByTest.get(testId) ?? [];
    const officialChapters = normalizeBroadcastChapters(t.syllabus_chapters);

    const chapterDoneCounts = new Map<string, number>();
    for (const ch of officialChapters) {
      chapterDoneCounts.set(ch.id, 0);
    }

    const studentReadiness: TestStudentReadinessItem[] = [];
    let sumReadiness = 0;
    let lowReadinessCount = 0;

    for (const link of links) {
      const sid = String(link.student_id);
      const studentInfo = roster.studentMap.get(sid);
      if (!studentInfo) continue;

      const liveExam =
        (link.linked_exam_id
          ? examById.get(String(link.linked_exam_id))
          : undefined) ?? examByBroadcastStudent.get(`${testId}:${sid}`);

      const parsed = parseExamSyllabusPayload(liveExam?.syllabus_notes);
      const liveChapters: ExamChapterState[] = parsed.chapters;

      const rawReadiness = Number(
        liveExam?.readiness_percent ?? link.readiness_percent ?? 0,
      );
      const readinessPercent = Math.max(
        0,
        Math.min(100, Math.round(Number.isNaN(rawReadiness) ? 0 : rawReadiness)),
      );

      let completedChapters = 0;
      const totalChapters =
        officialChapters.length > 0
          ? officialChapters.length
          : liveChapters.length;

      if (officialChapters.length > 0) {
        const byId = new Map(liveChapters.map((c) => [c.id, c.done]));
        const byTitle = new Map(
          liveChapters.map((c) => [c.title.toLowerCase(), c.done]),
        );

        for (const off of officialChapters) {
          const isDone =
            byId.get(off.id) ?? byTitle.get(off.title.toLowerCase()) ?? false;
          if (isDone) {
            completedChapters += 1;
            chapterDoneCounts.set(
              off.id,
              (chapterDoneCounts.get(off.id) ?? 0) + 1,
            );
          }
        }
      } else {
        completedChapters = liveChapters.filter((c) => c.done).length;
      }

      sumReadiness += readinessPercent;
      aggregateReadinessSum += readinessPercent;
      aggregateStudentsTotal += 1;

      if (readinessPercent < 50) {
        lowReadinessCount += 1;
        studentsBelow50 += 1;
      }

      studentReadiness.push({
        studentId: sid,
        fullName: studentInfo.fullName,
        rollNo: studentInfo.rollNo,
        className: studentInfo.className,
        readinessPercent,
        completedChapters,
        totalChapters,
      });
    }

    studentReadiness.sort((a, b) => a.readinessPercent - b.readinessPercent);

    const targetedCount = studentReadiness.length;
    const weakestChapters: WeakChapterSummary[] = officialChapters
      .map((ch) => {
        const completedStudents = chapterDoneCounts.get(ch.id) ?? 0;
        const completionPercent =
          targetedCount > 0
            ? Math.round((completedStudents / targetedCount) * 100)
            : 0;
        return {
          id: ch.id,
          title: ch.title,
          completedStudents,
          totalStudents: targetedCount,
          completionPercent,
        };
      })
      .sort((a, b) => a.completionPercent - b.completionPercent);

    const averageReadiness =
      targetedCount > 0 ? Math.round(sumReadiness / targetedCount) : 0;

    const daysLeft = t.exam_date
      ? getDaysDifferenceFromKeys(String(t.exam_date), roster.todayKey)
      : null;

    const rawMode = String(t.target_mode || "all");
    const targetMode: BroadcastTargetMode =
      rawMode === "batch" || rawMode === "selected" ? rawMode : "all";

    return {
      id: testId,
      title: t.title,
      subjectName: t.subject_name ?? "General",
      examDate: t.exam_date ?? null,
      startTime: t.start_time ? String(t.start_time).slice(0, 5) : null,
      room: t.room ?? null,
      daysLeft,
      targetMode,
      batchId: t.batch_id ?? null,
      batchName: t.batch_id
        ? (roster.batchNameMap.get(String(t.batch_id)) ?? null)
        : null,
      createdAt: t.created_at,
      chapters: officialChapters,
      averageReadiness,
      lowReadinessCount,
      totalTargeted: targetedCount,
      weakestChapters,
      studentReadiness,
    };
  });

  const overallAverageReadiness =
    aggregateStudentsTotal > 0
      ? Math.round(aggregateReadinessSum / aggregateStudentsTotal)
      : 0;

  return {
    institute: roster.institute,
    batches: roster.batches,
    students: roster.students,
    tests,
    kpis: {
      totalTests: tests.length,
      averageReadiness: overallAverageReadiness,
      studentsBelow50,
    },
  };
}
