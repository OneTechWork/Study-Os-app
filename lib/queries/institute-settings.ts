import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { InstituteRecord } from "@/lib/queries/institute";
import type { SubjectColor } from "@/types";

export interface InstituteSettingsData {
  id: string;
  email: string;
  teacherName: string;
  bio: string;
  avatarColor: SubjectColor;
  createdAt: string;
  institute: InstituteRecord;
  activeStudentsCount: number;
  batchesCount: number;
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

export async function getInstituteSettingsData(): Promise<InstituteSettingsData | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const admin = createAdminClient();

  let { data: instRow } = await admin
    .from("institutes")
    .select("*")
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

  const [{ data: profileRow }, studentsCountRes, batchesCountRes] =
    await Promise.all([
      admin
        .from("profiles")
        .select("full_name, bio, avatar_color, created_at")
        .eq("id", user.id)
        .maybeSingle(),
      admin
        .from("institute_students")
        .select("id", { count: "exact", head: true })
        .eq("institute_id", institute.id)
        .eq("status", "active"),
      admin
        .from("institute_batches")
        .select("id", { count: "exact", head: true })
        .eq("institute_id", institute.id),
    ]);

  const fallbackTeacherName =
    typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : (user.email?.split("@")[0] ?? "Teacher");

  const teacherName =
    typeof profileRow?.full_name === "string" && profileRow.full_name.trim()
      ? profileRow.full_name.trim()
      : fallbackTeacherName;

  const avatarColor = profileRow?.avatar_color
    ? normalizeColor(profileRow.avatar_color)
    : normalizeColor(user.user_metadata?.avatar_color);

  return {
    id: user.id,
    email: user.email ?? "",
    teacherName,
    bio: typeof profileRow?.bio === "string" ? profileRow.bio : "",
    avatarColor,
    createdAt:
      typeof profileRow?.created_at === "string"
        ? profileRow.created_at
        : (user.created_at ?? new Date().toISOString()),
    institute,
    activeStudentsCount: studentsCountRes.count ?? 0,
    batchesCount: batchesCountRes.count ?? 0,
  };
}
