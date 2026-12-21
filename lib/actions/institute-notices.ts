"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getInstituteOverviewData } from "@/lib/queries/institute";
import { sendInstitutePushToStudents } from "@/lib/push/institute-push";
import {
  fetchByIdChunks,
  resolveTargetStudentIds,
  type BroadcastTargetMode,
} from "@/lib/institute/sync-helpers";
import type {
  BroadcastOptionBatch,
  BroadcastOptionStudent,
} from "@/lib/queries/institute-broadcasts";

export interface SentNoticeItem {
  id: string;
  title: string;
  message: string;
  priority: "medium" | "high";
  targetMode: BroadcastTargetMode;
  batchId: string | null;
  batchName: string | null;
  recipientCount: number;
  createdAt: string;
}

export interface TeacherActivityNotification {
  id: string;
  title: string;
  body: string;
  category: string;
  url: string;
  isRead: boolean;
  createdAt: string;
}

export interface InstituteNoticesData {
  institute: {
    id: string;
    name: string;
  };
  batches: BroadcastOptionBatch[];
  students: BroadcastOptionStudent[];
  notices: SentNoticeItem[];
  activityFeed: TeacherActivityNotification[];
}

export interface NoticeActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

export async function getInstituteNoticesData(): Promise<InstituteNoticesData | null> {
  const overview = await getInstituteOverviewData();
  if (!overview) return null;

  const admin = createAdminClient();

  const [noticesRes, activityRes] = await Promise.all([
    admin
      .from("institute_broadcasts")
      .select("id, batch_id, target_mode, title, description, priority, created_at")
      .eq("institute_id", overview.institute.id)
      .eq("type", "notice")
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("user_notifications")
      .select("id, title, body, category, url, is_read, created_at")
      .eq("user_id", overview.institute.ownerId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const noticeRows = noticesRes.data ?? [];
  const noticeIds = noticeRows.map((n) => String(n.id));
  const activeStudentSet = new Set(
    overview.students.map((s) => s.studentId),
  );

  const linkRows = await fetchByIdChunks<{
    broadcast_id: string;
    student_id: string;
  }>(noticeIds, (chunk, from, to) =>
    admin
      .from("broadcast_student_links")
      .select("broadcast_id, student_id")
      .in("broadcast_id", chunk)
      .range(from, to),
  );

  const countByNoticeId = new Map<string, number>();
  for (const l of linkRows) {
    if (!activeStudentSet.has(String(l.student_id))) continue;
    const bid = String(l.broadcast_id);
    countByNoticeId.set(bid, (countByNoticeId.get(bid) ?? 0) + 1);
  }

  const batchNameMap = new Map(
    overview.batches.map((b) => [b.id, b.name]),
  );

  const notices: SentNoticeItem[] = noticeRows.map((row) => {
    const rawMode = String(row.target_mode || "all");
    const targetMode: BroadcastTargetMode =
      rawMode === "batch" || rawMode === "selected" ? rawMode : "all";
    const priority: "medium" | "high" =
      row.priority === "high" ? "high" : "medium";

    return {
      id: String(row.id),
      title: row.title,
      message: row.description ?? "",
      priority,
      targetMode,
      batchId: row.batch_id ? String(row.batch_id) : null,
      batchName: row.batch_id
        ? (batchNameMap.get(String(row.batch_id)) ?? null)
        : null,
      recipientCount: countByNoticeId.get(String(row.id)) ?? 0,
      createdAt: row.created_at,
    };
  });

  const batches: BroadcastOptionBatch[] = overview.batches.map((b) => ({
    id: b.id,
    name: b.name,
    subjectName: b.subjectName,
    color: b.color,
    enrolledStudentIds: b.enrolledStudentIds,
  }));

  const students: BroadcastOptionStudent[] = overview.students.map((s) => ({
    studentId: s.studentId,
    fullName: s.fullName,
    rollNo: s.rollNo,
    className: s.className,
    avatarColor: s.avatarColor,
  }));

  const activityFeed: TeacherActivityNotification[] = (
    activityRes.data ?? []
  ).map((n) => ({
    id: String(n.id),
    title: n.title,
    body: n.body,
    category: n.category ?? "system",
    url: n.url ?? "/institute/students",
    isRead: Boolean(n.is_read),
    createdAt: n.created_at,
  }));

  return {
    institute: {
      id: overview.institute.id,
      name: overview.institute.name,
    },
    batches,
    students,
    notices,
    activityFeed,
  };
}

export async function createNoticeBroadcastAction(input: {
  title: string;
  message: string;
  priority: "medium" | "high";
  targetMode: BroadcastTargetMode;
  batchId?: string;
  selectedStudentIds?: string[];
}): Promise<NoticeActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const admin = createAdminClient();
  const { data: institute } = await admin
    .from("institutes")
    .select("id, name, owner_id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!institute) {
    return { success: false, error: "Institute profile not found." };
  }

  const title = input.title.trim();
  const message = input.message.trim();

  if (title.length < 2 || title.length > 140) {
    return {
      success: false,
      error: "Notice title must be between 2 and 140 characters.",
    };
  }

  if (message.length < 2 || message.length > 1000) {
    return {
      success: false,
      error: "Message must be between 2 and 1000 characters.",
    };
  }

  const priority: "medium" | "high" =
    input.priority === "high" ? "high" : "medium";
  const targetMode: BroadcastTargetMode =
    input.targetMode === "batch" || input.targetMode === "selected"
      ? input.targetMode
      : "all";

  const targetIds = await resolveTargetStudentIds(
    admin,
    institute.id,
    targetMode,
    input.batchId,
    input.selectedStudentIds,
  );

  if (targetIds.length === 0) {
    return {
      success: false,
      error: "No active students selected for this notice.",
    };
  }

  const { data: broadcast, error: insertError } = await admin
    .from("institute_broadcasts")
    .insert({
      institute_id: institute.id,
      batch_id: targetMode === "batch" ? input.batchId || null : null,
      target_mode: targetMode,
      target_student_ids: targetMode === "selected" ? targetIds : [],
      type: "notice",
      title,
      description: message,
      priority,
    })
    .select("id")
    .single();

  if (insertError || !broadcast) {
    return {
      success: false,
      error: insertError?.message ?? "Failed to create notice broadcast.",
    };
  }

  const nowIso = new Date().toISOString();
  const linkPayloads = targetIds.map((studentId) => ({
    broadcast_id: broadcast.id,
    student_id: studentId,
    status: "completed",
    readiness_percent: 100,
    completed_at: nowIso,
  }));

  for (let i = 0; i < linkPayloads.length; i += 200) {
    const chunk = linkPayloads.slice(i, i + 200);
    const { error: linksError } = await admin
      .from("broadcast_student_links")
      .insert(chunk);

    if (linksError) {
      await admin.from("institute_broadcasts").delete().eq("id", broadcast.id);
      return { success: false, error: linksError.message };
    }
  }

  const formattedTitle = `${priority === "high" ? "🚨 " : "📢 "}${institute.name}: ${title}`;

  for (let i = 0; i < targetIds.length; i += 200) {
    const chunk = targetIds.slice(i, i + 200);
    await admin.from("user_notifications").insert(
      chunk.map((studentId) => ({
        user_id: studentId,
        title: formattedTitle,
        body: message,
        category: "institute",
        url: "/dashboard",
      })),
    );
  }

  await sendInstitutePushToStudents(admin, targetIds, {
    title: formattedTitle,
    body: message,
    url: "/dashboard",
    tag: `notice-${broadcast.id}`,
  });

  revalidatePath("/institute/notices");
  revalidatePath("/institute/dashboard");

  return {
    success: true,
    message: `Notice broadcasted to ${targetIds.length} student(s)!`,
  };
}

export async function deleteNoticeBroadcastAction(
  broadcastId: string,
): Promise<NoticeActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const cleanId = broadcastId?.trim();
  if (!cleanId) {
    return { success: false, error: "Invalid notice identifier." };
  }

  const admin = createAdminClient();
  const { data: institute } = await admin
    .from("institutes")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!institute) {
    return { success: false, error: "Institute profile not found." };
  }

  const { error } = await admin
    .from("institute_broadcasts")
    .delete()
    .eq("id", cleanId)
    .eq("institute_id", institute.id)
    .eq("type", "notice");

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/institute/notices");
  revalidatePath("/institute/dashboard");

  return {
    success: true,
    message: "Notice deleted.",
  };
}
