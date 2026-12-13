"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchByIdChunks } from "@/lib/institute/sync-helpers";
import type { SubjectColor } from "@/types";

export interface InstituteSettingsActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

export interface ExportInstituteBackupResult
  extends InstituteSettingsActionResult {
  backupJson?: string;
  filename?: string;
}

const VALID_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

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
    .select("id, name, owner_id, join_code, coaching_type, city, subjects")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!institute) return null;
  return { supabase, user, institute, admin };
}

export async function updateInstituteProfileAction(input: {
  name: string;
  teacherName: string;
  coachingType: string;
  city?: string;
  subjects?: string;
  bio?: string;
  avatarColor?: SubjectColor;
}): Promise<InstituteSettingsActionResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const name = input.name.trim();
  const teacherName = input.teacherName.trim();
  if (name.length < 2 || name.length > 120) {
    return {
      success: false,
      error: "Institute name must be between 2 and 120 characters.",
    };
  }

  if (teacherName.length < 2 || teacherName.length > 100) {
    return {
      success: false,
      error: "Teacher / founder name must be between 2 and 100 characters.",
    };
  }

  const bio = (input.bio ?? "").trim();
  if (bio.length > 300) {
    return {
      success: false,
      error: "Institute bio / motto cannot exceed 300 characters.",
    };
  }

  const coachingType =
    input.coachingType.trim().slice(0, 80) || "Coaching Institute";
  const city = input.city?.trim().slice(0, 80) || null;
  const avatarColor: SubjectColor =
    input.avatarColor && VALID_COLORS.has(input.avatarColor)
      ? input.avatarColor
      : "violet";

  const seenSubjects = new Set<string>();
  const subjectsArr: string[] = [];
  for (const rawItem of (input.subjects ?? "").split(",")) {
    const cleaned = rawItem.trim().slice(0, 60);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seenSubjects.has(key)) {
      seenSubjects.add(key);
      subjectsArr.push(cleaned);
    }
  }

  const nowIso = new Date().toISOString();

  const [{ error: instError }, { error: profileError }] = await Promise.all([
    ctx.admin
      .from("institutes")
      .update({
        name,
        coaching_type: coachingType,
        city,
        subjects: subjectsArr,
        updated_at: nowIso,
      })
      .eq("id", ctx.institute.id)
      .eq("owner_id", ctx.user.id),
    ctx.admin.from("profiles").upsert({
      id: ctx.user.id,
      full_name: teacherName,
      bio: bio.length > 0 ? bio : null,
      avatar_color: avatarColor,
      updated_at: nowIso,
    }),
  ]);

  if (instError || profileError) {
    return {
      success: false,
      error:
        instError?.message ??
        profileError?.message ??
        "Unable to save institute profile.",
    };
  }

  try {
    await ctx.admin.auth.admin.updateUserById(ctx.user.id, {
      user_metadata: {
        ...(ctx.user.user_metadata ?? {}),
        full_name: teacherName,
        institute_name: name,
        avatar_color: avatarColor,
      },
    });
  } catch {
    // DB rows persisted cleanly
  }

  revalidatePath("/(institute)", "layout");
  revalidatePath("/institute/settings");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/analytics");
  revalidatePath("/institute/notices");

  return {
    success: true,
    message: "Institute & founder profile saved.",
  };
}

export async function updateInstituteEmailAction(
  newEmail: string,
): Promise<InstituteSettingsActionResult> {
  const trimmedEmail = newEmail.trim().toLowerCase();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return {
      success: false,
      error: "Please enter a valid email address.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  if (user.email?.toLowerCase() === trimmedEmail) {
    return {
      success: false,
      error: "New email address must be different from your current email.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    email: trimmedEmail,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Unable to initiate email change.",
    };
  }

  return {
    success: true,
    message: `Confirmation sent to ${trimmedEmail}. Verify your inbox to complete the change.`,
  };
}

export async function updateInstitutePasswordAction(
  newPassword: string,
  confirmPassword: string,
): Promise<InstituteSettingsActionResult> {
  if (newPassword.length < 8) {
    return {
      success: false,
      error: "New password must be at least 8 characters long.",
    };
  }

  if (newPassword !== confirmPassword) {
    return {
      success: false,
      error: "Passwords do not match.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Unable to update password.",
    };
  }

  return {
    success: true,
    message: "Account password updated successfully.",
  };
}

export async function exportInstituteBackupAction(): Promise<ExportInstituteBackupResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return {
      success: false,
      error: "Unauthorized or expired institute session.",
    };
  }

  const [profileRes, batchesRes, studentsRes, broadcastsRes] =
    await Promise.all([
      ctx.admin
        .from("profiles")
        .select("id, full_name, bio, avatar_color, created_at")
        .eq("id", ctx.user.id)
        .maybeSingle(),
      ctx.admin
        .from("institute_batches")
        .select("*")
        .eq("institute_id", ctx.institute.id)
        .order("created_at", { ascending: false }),
      ctx.admin
        .from("institute_students")
        .select("id, student_id, roll_no, status, connected_via, joined_at")
        .eq("institute_id", ctx.institute.id)
        .eq("status", "active")
        .order("joined_at", { ascending: false }),
      ctx.admin
        .from("institute_broadcasts")
        .select("*")
        .eq("institute_id", ctx.institute.id)
        .order("created_at", { ascending: false }),
    ]);

  const batchIds = (batchesRes.data ?? []).map((b) => String(b.id));
  const studentIds = (studentsRes.data ?? []).map((s) => String(s.student_id));

  const [enrollments, studentProfiles] = await Promise.all([
    fetchByIdChunks(batchIds, (chunk, from, to) =>
      ctx.admin
        .from("batch_enrollments")
        .select("id, batch_id, student_id, enrolled_at")
        .in("batch_id", chunk)
        .range(from, to),
    ),
    fetchByIdChunks(studentIds, (chunk, from, to) =>
      ctx.admin
        .from("profiles")
        .select("id, full_name, class_name")
        .in("id", chunk)
        .range(from, to),
    ),
  ]);

  const profileById = new Map(
    studentProfiles.map((p) => [String(p.id), p]),
  );

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "StudyOS Institute OS",
    accountEmail: ctx.user.email,
    founderProfile: profileRes.data ?? null,
    institute: ctx.institute,
    batches: batchesRes.data ?? [],
    connectedStudents: (studentsRes.data ?? []).map((st) => {
      const prof = profileById.get(String(st.student_id));
      return {
        ...st,
        studentName: prof?.full_name ?? "Student",
        className: prof?.class_name ?? null,
      };
    }),
    batchEnrollments: enrollments,
    broadcasts: broadcastsRes.data ?? [],
  };

  const todaySlug = new Date().toISOString().slice(0, 10);

  return {
    success: true,
    filename: `studyos-institute-backup-${todaySlug}.json`,
    backupJson: JSON.stringify(payload, null, 2),
    message: "Full coaching institute backup generated.",
  };
}

export async function clearInstituteNoticesAction(): Promise<InstituteSettingsActionResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const { error } = await ctx.admin
    .from("institute_broadcasts")
    .delete()
    .eq("institute_id", ctx.institute.id)
    .eq("type", "notice");

  if (error) {
    return {
      success: false,
      error: error.message || "Unable to clear coaching notices.",
    };
  }

  revalidatePath("/institute/notices");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/settings");

  return {
    success: true,
    message: "All sent coaching notices have been cleared.",
  };
}

export async function clearInstituteBroadcastsAction(): Promise<InstituteSettingsActionResult> {
  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return { success: false, error: "Unauthorized institute session." };
  }

  const { error } = await ctx.admin
    .from("institute_broadcasts")
    .delete()
    .eq("institute_id", ctx.institute.id)
    .in("type", ["homework", "routine", "test"]);

  if (error) {
    return {
      success: false,
      error: error.message || "Unable to clear homework & test broadcasts.",
    };
  }

  revalidatePath("/institute/homework");
  revalidatePath("/institute/exams");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/analytics");
  revalidatePath("/institute/students");
  revalidatePath("/institute/settings");
  revalidatePath("/tasks");
  revalidatePath("/exams");
  revalidatePath("/dashboard");

  return {
    success: true,
    message:
      "All coaching homework, routines & test broadcasts have been cleared.",
  };
}

export async function deleteInstituteAccountPermanentlyAction(
  confirmationText: string,
): Promise<InstituteSettingsActionResult> {
  if (confirmationText.trim() !== "DELETE") {
    return {
      success: false,
      error: 'Please type "DELETE" in capital letters to confirm.',
    };
  }

  const ctx = await getAuthenticatedInstituteContext();
  if (!ctx) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  try {
    // Delete Auth user first so ON DELETE CASCADE cleanly removes institutes and child tables atomically.
    const { error: deleteUserError } =
      await ctx.admin.auth.admin.deleteUser(ctx.user.id);

    if (deleteUserError) {
      return {
        success: false,
        error:
          deleteUserError.message ||
          "Unable to permanently delete institute account. Please try again.",
      };
    }

    // Fallback cleanup if any constraint was deferred or partial
    await Promise.allSettled([
      ctx.admin
        .from("push_subscriptions")
        .delete()
        .eq("user_id", ctx.user.id),
      ctx.admin
        .from("user_notifications")
        .delete()
        .eq("user_id", ctx.user.id),
      ctx.admin.from("institutes").delete().eq("id", ctx.institute.id),
      ctx.admin.from("profiles").delete().eq("id", ctx.user.id),
    ]);

    try {
      await ctx.supabase.auth.signOut();
    } catch {
      // Session already invalidated on deleted auth user
    }

    return {
      success: true,
      message: "Your StudyOS institute and account have been permanently deleted.",
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Server configuration error while deleting institute account.",
    };
  }
}
