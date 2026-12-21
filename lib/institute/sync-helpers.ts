import type { SupabaseClient } from "@supabase/supabase-js";
import type { SubjectColor } from "@/types";

export type BroadcastTargetMode = "all" | "batch" | "selected";

export interface SyncBatchShape {
  id: string;
  name: string;
  subject_name: string;
  color: string | null;
  repeat_days: number[];
  start_time: string;
  end_time: string;
  room: string | null;
}

export interface ExamChapterState {
  id: string;
  title: string;
  done: boolean;
}

const VALID_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

export function normalizeSubjectColor(raw: unknown): SubjectColor {
  return typeof raw === "string" && VALID_COLORS.has(raw as SubjectColor)
    ? (raw as SubjectColor)
    : "violet";
}

export function sanitizeDaysArray(
  raw: unknown,
  fallback: number[] = [0, 1, 2, 3, 4, 5],
): number[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = Array.from(
    new Set(
      raw
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    ),
  ).sort((a, b) => a - b);

  return cleaned.length > 0 ? cleaned : fallback;
}

/**
 * Ensures the student has a matching `public.subjects` record for a coaching batch
 * (because `public.timetable.subject_id` is NOT NULL in the live schema) and
 * idempotently replaces that student's timetable slots for `institute_batch_id`.
 */
export async function syncBatchTimetableToStudent(
  admin: SupabaseClient,
  studentId: string,
  batch: SyncBatchShape,
  instituteName: string,
): Promise<{ success: boolean; error?: string }> {
  const { error: deleteError } = await admin
    .from("timetable")
    .delete()
    .eq("user_id", studentId)
    .eq("institute_batch_id", batch.id);

  if (deleteError) {
    console.error(
      "[institute-sync] Failed clearing previous batch timetable rows:",
      deleteError.message,
    );
    return { success: false, error: deleteError.message };
  }

  const cleanSubjectName =
    batch.subject_name.trim().slice(0, 80) || "Coaching Class";
  const normalizedTarget = cleanSubjectName.toLowerCase();

  const { data: existingSubjects, error: subjectLookupError } = await admin
    .from("subjects")
    .select("id, name")
    .eq("user_id", studentId);

  if (subjectLookupError) {
    console.error(
      "[institute-sync] Failed loading student subjects:",
      subjectLookupError.message,
    );
    return { success: false, error: subjectLookupError.message };
  }

  let subjectId =
    (existingSubjects ?? []).find(
      (s) =>
        typeof s.name === "string" &&
        s.name.trim().toLowerCase() === normalizedTarget,
    )?.id ?? null;

  if (!subjectId) {
    const { data: insertedSubject, error: subjectInsertError } = await admin
      .from("subjects")
      .insert({
        user_id: studentId,
        name: cleanSubjectName,
        color: normalizeSubjectColor(batch.color),
        teacher: instituteName.trim().slice(0, 80) || null,
        target_hours_per_week: 6.0,
      })
      .select("id")
      .single();

    if (subjectInsertError || !insertedSubject?.id) {
      console.error(
        "[institute-sync] Failed creating batch subject for student:",
        subjectInsertError?.message,
      );
      return {
        success: false,
        error:
          subjectInsertError?.message ?? "Unable to provision batch subject.",
      };
    }

    subjectId = insertedSubject.id;
  }

  const days = sanitizeDaysArray(batch.repeat_days);
  const startTime = String(batch.start_time).slice(0, 5);
  const endTime = String(batch.end_time).slice(0, 5);
  const topicText = `${batch.name} (${instituteName})`.trim().slice(0, 120);
  const roomText = (batch.room?.trim() || instituteName).trim().slice(0, 40);

  const rows = days.map((dayOfWeek) => ({
    user_id: studentId,
    subject_id: subjectId,
    institute_batch_id: batch.id,
    batch_id: batch.id,
    day_of_week: dayOfWeek,
    start_time: startTime,
    end_time: endTime,
    topic: topicText,
    room: roomText || null,
  }));

  if (rows.length > 0) {
    const { error: insertError } = await admin.from("timetable").insert(rows);
    if (insertError) {
      console.error(
        "[institute-sync] Failed inserting batch timetable rows:",
        insertError.message,
      );
      return { success: false, error: insertError.message };
    }
  }

  return { success: true };
}

export async function removeBatchTimetableForStudents(
  admin: SupabaseClient,
  studentIds: string[],
  batchId: string,
): Promise<void> {
  if (studentIds.length === 0) return;

  for (let i = 0; i < studentIds.length; i += 150) {
    const chunk = studentIds.slice(i, i + 150);
    const { error } = await admin
      .from("timetable")
      .delete()
      .in("user_id", chunk)
      .eq("institute_batch_id", batchId);

    if (error) {
      console.error(
        "[institute-sync] Failed deleting removed batch timetable rows:",
        error.message,
      );
    }
  }
}

/**
 * Removes a student's coaching batch enrollments and synced `public.timetable`
 * periods for `instituteId`, then marks their `institute_students` row as
 * `'removed'`. Used identically by both teacher removal and student self-disconnect
 * so synced classes never remain orphaned on a disconnected student's timetable.
 */
export async function cleanupStudentInstituteMembership(
  client: SupabaseClient,
  params: {
    studentId: string;
    instituteId: string;
    linkId?: string;
  },
): Promise<{ success: boolean; error?: string }> {
  const { studentId, instituteId, linkId } = params;

  const { data: instBatches, error: batchesError } = await client
    .from("institute_batches")
    .select("id")
    .eq("institute_id", instituteId);

  if (batchesError) {
    console.error(
      "[institute-sync] Failed loading batches for membership cleanup:",
      batchesError.message,
    );
  }

  const batchIds = (instBatches ?? []).map((b) => String(b.id));

  if (batchIds.length > 0) {
    const [enrollRes, timetableRes] = await Promise.all([
      client
        .from("batch_enrollments")
        .delete()
        .in("batch_id", batchIds)
        .eq("student_id", studentId),
      client
        .from("timetable")
        .delete()
        .in("institute_batch_id", batchIds)
        .eq("user_id", studentId),
    ]);

    if (enrollRes.error) {
      console.error(
        "[institute-sync] Failed clearing batch enrollments on disconnect:",
        enrollRes.error.message,
      );
    }
    if (timetableRes.error) {
      console.error(
        "[institute-sync] Failed clearing timetable slots on disconnect:",
        timetableRes.error.message,
      );
    }
  }

  let query = client
    .from("institute_students")
    .update({ status: "removed" })
    .eq("student_id", studentId);

  if (linkId) {
    query = query.eq("id", linkId);
  } else {
    query = query.eq("institute_id", instituteId);
  }

  const { error: updateError } = await query;
  if (updateError) {
    return { success: false, error: updateError.message };
  }

  return { success: true };
}

/**
 * Resolves deduplicated active `student_id`s inside `instituteId` matching the chosen
 * target audience (`all`, `batch`, or `selected`), strictly enforcing the `status='active'`
 * privacy boundary.
 */
export async function resolveTargetStudentIds(
  admin: SupabaseClient,
  instituteId: string,
  targetMode: BroadcastTargetMode,
  batchId?: string | null,
  selectedStudentIds?: string[] | null,
): Promise<string[]> {
  const activeLinks = await fetchAllPaged<{ student_id: string }>((from, to) =>
    admin
      .from("institute_students")
      .select("student_id")
      .eq("institute_id", instituteId)
      .eq("status", "active")
      .range(from, to),
  );

  if (activeLinks.length === 0) {
    return [];
  }

  const activeSet = new Set(activeLinks.map((row) => String(row.student_id)));

  if (targetMode === "all") {
    return Array.from(activeSet);
  }

  if (targetMode === "batch") {
    const cleanBatchId = batchId?.trim();
    if (!cleanBatchId) return [];

    const { data: ownedBatch } = await admin
      .from("institute_batches")
      .select("id")
      .eq("id", cleanBatchId)
      .eq("institute_id", instituteId)
      .maybeSingle();

    if (!ownedBatch) return [];

    const enrollments = await fetchAllPaged<{ student_id: string }>(
      (from, to) =>
        admin
          .from("batch_enrollments")
          .select("student_id")
          .eq("batch_id", cleanBatchId)
          .range(from, to),
    );

    return Array.from(
      new Set(
        enrollments
          .map((e) => String(e.student_id))
          .filter((id) => activeSet.has(id)),
      ),
    );
  }

  if (targetMode === "selected") {
    return Array.from(
      new Set(
        (selectedStudentIds ?? [])
          .map((id) => String(id).trim())
          .filter((id) => activeSet.has(id)),
      ),
    );
  }

  return [];
}

/**
 * Matches each student's existing `public.subjects` row by case-insensitive subject name
 * without auto-creating extra personal study subjects on tasks/exams.
 */
export async function matchStudentSubjectMap(
  admin: SupabaseClient,
  studentIds: string[],
  subjectName: string,
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const target = subjectName.trim().toLowerCase();
  if (!target || studentIds.length === 0) return result;

  const subjectRows = await fetchByIdChunks<{
    id: string;
    user_id: string;
    name: string;
  }>(studentIds, (chunk, from, to) =>
    admin
      .from("subjects")
      .select("id, user_id, name")
      .in("user_id", chunk)
      .range(from, to),
  );

  for (const row of subjectRows) {
    const uid = String(row.user_id);
    if (result.has(uid)) continue;
    if (
      typeof row.name === "string" &&
      row.name.trim().toLowerCase() === target
    ) {
      result.set(uid, String(row.id));
    }
  }

  return result;
}

/**
 * Parses `public.exams.syllabus_notes` JSON structure produced by `lib/actions/exams.ts`
 * and `SyllabusChecklistModal` (`{ notes, chapters: [{ id, title, done }] }`).
 */
export function parseExamSyllabusPayload(
  rawNotes: string | null | undefined,
): {
  notes: string;
  chapters: ExamChapterState[];
} {
  if (!rawNotes || rawNotes.trim().length === 0) {
    return { notes: "", chapters: [] };
  }

  try {
    const parsed = JSON.parse(rawNotes);
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray(parsed.chapters)
    ) {
      return {
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        chapters: parsed.chapters
          .map(
            (
              item: {
                id?: string;
                title?: string;
                done?: boolean;
                completed?: boolean;
              },
              idx: number,
            ) => ({
              id: typeof item.id === "string" && item.id ? item.id : `ch-${idx}`,
              title: String(item.title ?? "").trim(),
              done: Boolean(item.done ?? item.completed),
            }),
          )
          .filter((c: ExamChapterState) => c.title.length > 0),
      };
    }
  } catch {
    // Plain-text legacy syllabus notes
  }

  return { notes: rawNotes, chapters: [] };
}

const SUPABASE_PAGE_SIZE = 1000;
const MAX_PAGINATION_PAGES = 50;

/**
 * Fetches every row from a PostgREST query via `.range(from, to)` pagination
 * so 100+ student datasets are never silently truncated at 1,000 rows.
 */
export async function fetchAllPaged<T>(
  queryPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error?: { message: string } | null }>,
): Promise<T[]> {
  const results: T[] = [];
  for (let page = 0; page < MAX_PAGINATION_PAGES; page += 1) {
    const from = page * SUPABASE_PAGE_SIZE;
    const to = from + SUPABASE_PAGE_SIZE - 1;
    const { data, error } = await queryPage(from, to);
    if (error) {
      console.error("[institute-sync] Paginated query error:", error.message);
      break;
    }
    if (!data || data.length === 0) break;
    results.push(...data);
    if (data.length < SUPABASE_PAGE_SIZE) break;
  }
  return results;
}

/**
 * Chunks `.in(...)` UUID lists (150 IDs per request) and paginates each chunk
 * so large cohorts avoid URL-length overflow and 1,000-row truncation.
 */
export async function fetchByIdChunks<T>(
  ids: string[],
  queryChunkPage: (
    chunk: string[],
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error?: { message: string } | null }>,
  chunkSize = 150,
): Promise<T[]> {
  const uniqueIds = Array.from(
    new Set(ids.filter((id) => typeof id === "string" && id.length > 0)),
  );
  if (uniqueIds.length === 0) return [];

  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    chunks.push(uniqueIds.slice(i, i + chunkSize));
  }

  const chunkResults = await Promise.all(
    chunks.map((chunk) =>
      fetchAllPaged((from, to) => queryChunkPage(chunk, from, to)),
    ),
  );
  return chunkResults.flat();
}
