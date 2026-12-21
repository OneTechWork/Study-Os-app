import { cache } from "react";
import { getCachedServerUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getZonedDateParts } from "@/lib/date-utils";
import { getInstituteRequestTimeZone } from "@/lib/timezone-server";
import {
  fetchAllPaged,
  fetchByIdChunks,
  sanitizeDaysArray,
} from "@/lib/institute/sync-helpers";
import type { SubjectColor } from "@/types";

export interface InstituteRecord {
  id: string;
  ownerId: string;
  name: string;
  joinCode: string;
  coachingType: string;
  city: string | null;
  subjects: string[];
}

export interface InstituteBatchItem {
  id: string;
  instituteId: string;
  name: string;
  subjectName: string;
  color: SubjectColor;
  repeatDays: number[];
  startTime: string;
  endTime: string;
  room: string | null;
  enrolledCount: number;
  enrolledStudentIds: string[];
}

export interface ConnectedStudentRow {
  linkId: string;
  studentId: string;
  fullName: string;
  className: string | null;
  schoolName: string | null;
  avatarColor: SubjectColor;
  rollNo: string | null;
  connectedVia: string;
  joinedAt: string;
  batches: Array<{ id: string; name: string; color: SubjectColor }>;
  focusMinutes7d: number;
  lastStudyDate: string | null;
  pendingBroadcastTasks: number;
  completedBroadcastTasks: number;
}

export interface InstituteOverviewData {
  institute: InstituteRecord;
  teacherName: string;
  teacherEmail: string;
  teacherAvatarColor: SubjectColor;
  effectiveTimeZone: string;
  batches: InstituteBatchItem[];
  students: ConnectedStudentRow[];
  stats: {
    totalStudents: number;
    totalBatches: number;
    homeworkCompletionRate: number | null;
    avgWeeklyFocusHours: number;
  };
}

const VALID_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

function normalizeColor(raw: unknown): SubjectColor {
  return typeof raw === "string" && VALID_COLORS.has(raw as SubjectColor)
    ? (raw as SubjectColor)
    : "violet";
}

export interface InstituteShellData {
  institute: InstituteRecord;
  teacherName: string;
  teacherEmail: string;
  teacherAvatarColor: SubjectColor;
  effectiveTimeZone: string;
  searchBatches: Array<{
    id: string;
    name: string;
    subjectName: string;
    enrolledCount: number;
  }>;
  searchStudents: Array<{
    studentId: string;
    fullName: string;
    rollNo: string | null;
    className: string | null;
  }>;
  searchBroadcasts: Array<{
    id: string;
    type: string;
    title: string;
    subjectName: string | null;
  }>;
}

export const getInstituteShellData = cache(
  async (): Promise<InstituteShellData | null> => {
    const user = await getCachedServerUser();
    if (!user) return null;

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

    const institute: InstituteRecord = {
      id: instRow.id,
      ownerId: instRow.owner_id,
      name: instRow.name,
      joinCode: instRow.join_code,
      coachingType: instRow.coaching_type ?? "Coaching Institute",
      city: instRow.city ?? null,
      subjects: Array.isArray(instRow.subjects) ? instRow.subjects : [],
    };

    const [batchRows, studentLinks, broadcastRes, { data: teacherProfile }] =
      await Promise.all([
        fetchAllPaged<{ id: string; name: string; subject_name: string }>(
          (from, to) =>
            admin
              .from("institute_batches")
              .select("id, name, subject_name")
              .eq("institute_id", institute.id)
              .order("created_at", { ascending: false })
              .range(from, to),
        ),
        fetchAllPaged<{ student_id: string; roll_no: string | null }>(
          (from, to) =>
            admin
              .from("institute_students")
              .select("student_id, roll_no")
              .eq("institute_id", institute.id)
              .eq("status", "active")
              .order("joined_at", { ascending: false })
              .range(from, to),
        ),
        admin
          .from("institute_broadcasts")
          .select("id, type, title, subject_name")
          .eq("institute_id", institute.id)
          .in("type", ["homework", "routine", "test"])
          .order("created_at", { ascending: false })
          .limit(20),
        admin
          .from("profiles")
          .select("full_name, avatar_color, timezone")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

    const effectiveTz = await getInstituteRequestTimeZone(
      teacherProfile?.timezone,
    );

    const batchIds = batchRows.map((b) => String(b.id));
    const studentIds = studentLinks.map((s) => String(s.student_id));
    const activeStudentSet = new Set(studentIds);

    const [enrollmentRows, profileRows] = await Promise.all([
      fetchByIdChunks<{ batch_id: string; student_id: string }>(
        batchIds,
        (chunk, from, to) =>
          admin
            .from("batch_enrollments")
            .select("batch_id, student_id")
            .in("batch_id", chunk)
            .range(from, to),
      ),
      fetchByIdChunks<{
        id: string;
        full_name: string | null;
        class_name: string | null;
      }>(studentIds, (chunk, from, to) =>
        admin
          .from("profiles")
          .select("id, full_name, class_name")
          .in("id", chunk)
          .range(from, to),
      ),
    ]);

    const enrolledCounts = new Map<string, number>();
    const countedPairs = new Set<string>();
    for (const en of enrollmentRows) {
      const sid = String(en.student_id);
      if (!activeStudentSet.has(sid)) continue;
      const bid = String(en.batch_id);
      const pairKey = `${bid}:${sid}`;
      if (countedPairs.has(pairKey)) continue;
      countedPairs.add(pairKey);
      enrolledCounts.set(bid, (enrolledCounts.get(bid) ?? 0) + 1);
    }

    const profileMap = new Map(profileRows.map((p) => [p.id, p]));

    const resolvedTeacherName =
      teacherProfile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()
        ? user.user_metadata.full_name.trim()
        : (user.email?.split("@")[0] ?? "Teacher"));

    const resolvedTeacherAvatarColor = teacherProfile?.avatar_color
      ? normalizeColor(teacherProfile.avatar_color)
      : normalizeColor(user.user_metadata?.avatar_color);

    return {
      institute,
      teacherName: resolvedTeacherName,
      teacherEmail: user.email ?? "",
      teacherAvatarColor: resolvedTeacherAvatarColor,
      effectiveTimeZone: effectiveTz,
      searchBatches: batchRows.map((b) => ({
        id: String(b.id),
        name: b.name,
        subjectName: b.subject_name,
        enrolledCount: enrolledCounts.get(String(b.id)) ?? 0,
      })),
      searchStudents: studentLinks.map((link) => {
        const prof = profileMap.get(String(link.student_id));
        return {
          studentId: String(link.student_id),
          fullName: prof?.full_name?.trim() || "Student",
          rollNo: link.roll_no ?? null,
          className: prof?.class_name ?? null,
        };
      }),
      searchBroadcasts: (broadcastRes.data ?? []).map((br) => ({
        id: String(br.id),
        type: String(br.type),
        title: String(br.title),
        subjectName: br.subject_name ? String(br.subject_name) : null,
      })),
    };
  },
);

export const getInstituteOverviewData = cache(
  async (): Promise<InstituteOverviewData | null> => {
    const user = await getCachedServerUser();
    if (!user) return null;

  const admin = createAdminClient();

  let { data: instRow } = await admin
    .from("institutes")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  // Safety fallback if institute row was not created yet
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
      .select("*")
      .single();

    instRow = createdInst;
  }

  if (!instRow) return null;

  const institute: InstituteRecord = {
    id: instRow.id,
    ownerId: instRow.owner_id,
    name: instRow.name,
    joinCode: instRow.join_code,
    coachingType: instRow.coaching_type ?? "Coaching Institute",
    city: instRow.city ?? null,
    subjects: Array.isArray(instRow.subjects) ? instRow.subjects : [],
  };

  const [
    batchRows,
    studentLinks,
    broadcasts,
    { data: teacherProfile },
  ] = await Promise.all([
    fetchAllPaged((from, to) =>
      admin
        .from("institute_batches")
        .select("*")
        .eq("institute_id", institute.id)
        .order("created_at", { ascending: false })
        .range(from, to),
    ),
    fetchAllPaged((from, to) =>
      admin
        .from("institute_students")
        .select("id, student_id, roll_no, connected_via, joined_at")
        .eq("institute_id", institute.id)
        .eq("status", "active")
        .order("joined_at", { ascending: false })
        .range(from, to),
    ),
    fetchAllPaged((from, to) =>
      admin
        .from("institute_broadcasts")
        .select("id, type, repeat_days")
        .eq("institute_id", institute.id)
        .range(from, to),
    ),
    admin
      .from("profiles")
      .select("full_name, avatar_color, timezone")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const effectiveTz = await getInstituteRequestTimeZone(
    teacherProfile?.timezone,
  );
  const nowParts = getZonedDateParts(new Date(), effectiveTz);
  const todayKey = nowParts.dateKey;
  const todayMondayIdx = nowParts.mondayIndex;

  const batchIds = batchRows.map((b) => String(b.id));
  const studentIds = studentLinks.map((s) => String(s.student_id));
  const hwBroadcastMap = new Map(
    broadcasts
      .filter((b) => b.type === "homework" || b.type === "routine")
      .map((b) => [String(b.id), b]),
  );
  const hwBroadcastIds = Array.from(hwBroadcastMap.keys());

  const sevenDaysAgoIso = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [enrollmentRows, profileRows, sessionRows, linkRows] =
    await Promise.all([
      fetchByIdChunks(batchIds, (chunk, from, to) =>
        admin
          .from("batch_enrollments")
          .select("batch_id, student_id")
          .in("batch_id", chunk)
          .range(from, to),
      ),
      fetchByIdChunks(studentIds, (chunk, from, to) =>
        admin
          .from("profiles")
          .select("id, full_name, class_name, school_name, avatar_color")
          .in("id", chunk)
          .range(from, to),
      ),
      fetchByIdChunks(studentIds, (chunk, from, to) =>
        admin
          .from("study_sessions")
          .select("user_id, duration_minutes, started_at")
          .in("user_id", chunk)
          .gte("started_at", sevenDaysAgoIso)
          .range(from, to),
      ),
      hwBroadcastIds.length > 0 && studentIds.length > 0
        ? fetchByIdChunks(hwBroadcastIds, (chunk, from, to) =>
            admin
              .from("broadcast_student_links")
              .select("broadcast_id, student_id, linked_task_id, status")
              .in("broadcast_id", chunk)
              .range(from, to),
          )
        : Promise.resolve([]),
    ]);

  const routineTaskIds = Array.from(
    new Set(
      linkRows
        .filter(
          (l) => hwBroadcastMap.get(String(l.broadcast_id))?.type === "routine",
        )
        .map((l) => l.linked_task_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );
  const liveRoutineTasks =
    routineTaskIds.length > 0
      ? await fetchByIdChunks(routineTaskIds, (chunk, from, to) =>
          admin
            .from("tasks")
            .select("id, last_completed_date")
            .not("broadcast_id", "is", null)
            .in("id", chunk)
            .range(from, to),
        )
      : [];
  const liveRoutineDateMap = new Map(
    liveRoutineTasks.map((t) => [String(t.id), t.last_completed_date]),
  );

  const batchMap = new Map<
    string,
    { id: string; name: string; color: SubjectColor }
  >();
  const activeStudentSet = new Set(studentIds);
  const enrolledIdsByBatch = new Map<string, string[]>();

  for (const b of batchRows ?? []) {
    batchMap.set(b.id, {
      id: b.id,
      name: b.name,
      color: normalizeColor(b.color),
    });
  }

  const studentBatchesMap = new Map<
    string,
    Array<{ id: string; name: string; color: SubjectColor }>
  >();

  for (const en of enrollmentRows ?? []) {
    if (!activeStudentSet.has(en.student_id)) continue;

    const batchEnrolled = enrolledIdsByBatch.get(en.batch_id) ?? [];
    if (!batchEnrolled.includes(en.student_id)) {
      batchEnrolled.push(en.student_id);
      enrolledIdsByBatch.set(en.batch_id, batchEnrolled);
    }

    const batchInfo = batchMap.get(en.batch_id);
    if (batchInfo) {
      const list = studentBatchesMap.get(en.student_id) ?? [];
      list.push(batchInfo);
      studentBatchesMap.set(en.student_id, list);
    }
  }

  const batches: InstituteBatchItem[] = (batchRows ?? []).map((b) => {
    const enrolledIds = enrolledIdsByBatch.get(b.id) ?? [];
    return {
      id: b.id,
      instituteId: b.institute_id,
      name: b.name,
      subjectName: b.subject_name,
      color: normalizeColor(b.color),
      repeatDays: Array.isArray(b.repeat_days)
        ? b.repeat_days
        : [0, 1, 2, 3, 4, 5],
      startTime:
        typeof b.start_time === "string" ? b.start_time.slice(0, 5) : "16:00",
      endTime:
        typeof b.end_time === "string" ? b.end_time.slice(0, 5) : "17:00",
      room: b.room ?? null,
      enrolledCount: enrolledIds.length,
      enrolledStudentIds: enrolledIds,
    };
  });

  const profileMap = new Map((profileRows ?? []).map((p) => [p.id, p]));

  const focusMap = new Map<
    string,
    { minutes: number; lastDate: string | null }
  >();
  for (const s of sessionRows ?? []) {
    const prev = focusMap.get(s.user_id) ?? { minutes: 0, lastDate: null };
    const mins = Number(s.duration_minutes) || 0;
    const isNewer =
      !prev.lastDate || new Date(s.started_at) > new Date(prev.lastDate);
    focusMap.set(s.user_id, {
      minutes: prev.minutes + mins,
      lastDate: isNewer ? s.started_at : prev.lastDate,
    });
  }

  const taskStatsMap = new Map<string, { done: number; pending: number }>();
  for (const l of linkRows ?? []) {
    const sid = String(l.student_id);
    if (!activeStudentSet.has(sid)) continue;
    const meta = hwBroadcastMap.get(String(l.broadcast_id));
    if (!meta) continue;

    let isDone = l.status === "completed";
    if (meta.type === "routine") {
      const days =
        Array.isArray(meta.repeat_days) && meta.repeat_days.length > 0
          ? sanitizeDaysArray(meta.repeat_days, [])
          : [0, 1, 2, 3, 4, 5, 6];
      const scheduledToday = days.includes(todayMondayIdx);
      isDone = l.linked_task_id
        ? liveRoutineDateMap.get(String(l.linked_task_id)) === todayKey
        : l.status === "completed";
      if (!scheduledToday && !isDone) continue;
    }

    const prev = taskStatsMap.get(sid) ?? { done: 0, pending: 0 };
    if (isDone) prev.done += 1;
    else prev.pending += 1;
    taskStatsMap.set(sid, prev);
  }

  let totalDoneTasks = 0;
  let totalAllTasks = 0;
  let totalFocusMinutes = 0;

  const students: ConnectedStudentRow[] = (studentLinks ?? []).map((link) => {
    const prof = profileMap.get(link.student_id);
    const focus = focusMap.get(link.student_id) ?? {
      minutes: 0,
      lastDate: null,
    };
    const tStats = taskStatsMap.get(link.student_id) ?? { done: 0, pending: 0 };

    totalDoneTasks += tStats.done;
    totalAllTasks += tStats.done + tStats.pending;
    totalFocusMinutes += focus.minutes;

    return {
      linkId: link.id,
      studentId: link.student_id,
      fullName: prof?.full_name ?? "Student",
      className: prof?.class_name ?? null,
      schoolName: prof?.school_name ?? null,
      avatarColor: normalizeColor(prof?.avatar_color),
      rollNo: link.roll_no ?? null,
      connectedVia: link.connected_via,
      joinedAt: link.joined_at,
      batches: studentBatchesMap.get(link.student_id) ?? [],
      focusMinutes7d: focus.minutes,
      lastStudyDate: focus.lastDate,
      pendingBroadcastTasks: tStats.pending,
      completedBroadcastTasks: tStats.done,
    };
  });

  const homeworkCompletionRate =
    totalAllTasks > 0 ? Math.round((totalDoneTasks / totalAllTasks) * 100) : null;
  const avgWeeklyFocusHours =
    students.length > 0
      ? Number((totalFocusMinutes / 60 / students.length).toFixed(1))
      : 0;

  const resolvedTeacherName =
    teacherProfile?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : (user.email?.split("@")[0] ?? "Teacher"));

  const resolvedTeacherAvatarColor = teacherProfile?.avatar_color
    ? normalizeColor(teacherProfile.avatar_color)
    : normalizeColor(user.user_metadata?.avatar_color);

  return {
    institute,
    teacherName: resolvedTeacherName,
    teacherEmail: user.email ?? "",
    teacherAvatarColor: resolvedTeacherAvatarColor,
    effectiveTimeZone: effectiveTz,
    batches,
    students,
    stats: {
      totalStudents: students.length,
      totalBatches: batches.length,
      homeworkCompletionRate,
      avgWeeklyFocusHours,
    },
  };
});
