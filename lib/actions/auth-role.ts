"use server";

import { createClient } from "@/lib/supabase/server";
import { tryCreateAdminClient } from "@/lib/supabase/admin";
import { resolveAndSyncUserRole } from "@/lib/auth/resolve-role";

export interface CompleteInstituteRegistrationInput {
  fullName?: string;
  instituteName?: string;
  coachingType?: string;
  subjects?: string | null;
  city?: string | null;
}

export interface AuthRoleSyncResult {
  success: boolean;
  isInstituteOwner: boolean;
  redirectTo: "/institute/dashboard" | "/dashboard" | "/login";
  error?: string;
}

/**
 * Ensures an institute account's `public.institutes` row, `public.profiles.role`,
 * and `auth.users` metadata (`app_metadata.role` + `user_metadata.role`) are all
 * provisioned and locked to `'institute'` immediately after registration or login.
 */
export async function completeInstituteRegistrationAction(
  input?: CompleteInstituteRegistrationInput,
): Promise<AuthRoleSyncResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      isInstituteOwner: false,
      redirectTo: "/login",
      error: "Unauthorized session.",
    };
  }

  const admin = tryCreateAdminClient();
  const db = admin ?? supabase;

  const resolvedName =
    input?.fullName?.trim() ||
    (typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : (user.email?.split("@")[0] ?? "Teacher"));

  const resolvedInstituteName =
    input?.instituteName?.trim() ||
    (typeof user.user_metadata?.institute_name === "string" &&
    user.user_metadata.institute_name.trim()
      ? user.user_metadata.institute_name.trim()
      : `${resolvedName}'s Coaching`);

  const resolvedCoachingType =
    input?.coachingType?.trim() ||
    (typeof user.user_metadata?.coaching_type === "string" &&
    user.user_metadata.coaching_type.trim()
      ? user.user_metadata.coaching_type.trim()
      : "Coaching Institute");

  const resolvedCity =
    input?.city?.trim() ||
    (typeof user.user_metadata?.city === "string" &&
    user.user_metadata.city.trim()
      ? user.user_metadata.city.trim()
      : null);

  const rawSubjects =
    input?.subjects ??
    (typeof user.user_metadata?.subjects === "string"
      ? user.user_metadata.subjects
      : "");
  const subjectsArr = rawSubjects
    ? Array.from(
        new Set(
          rawSubjects
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      )
    : [];

  // 1. Ensure `public.institutes` row exists for this owner
  const { data: existingInst } = await db
    .from("institutes")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!existingInst) {
    let joinCode: string | null = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const { data: codeData } = await db.rpc("generate_studyos_code", {
        p_prefix: "INST",
        p_len: 6,
      });
      if (typeof codeData === "string" && codeData.trim()) {
        const candidate = codeData.trim().toUpperCase();
        const { data: collision } = await db
          .from("institutes")
          .select("id")
          .eq("join_code", candidate)
          .maybeSingle();
        if (!collision) {
          joinCode = candidate;
          break;
        }
      }
    }

    const finalJoinCode =
      joinCode ?? `INST-${Date.now().toString(36).toUpperCase().slice(-6)}`;

    const { error: insertErr } = await db.from("institutes").insert({
      owner_id: user.id,
      name: resolvedInstituteName,
      join_code: finalJoinCode,
      coaching_type: resolvedCoachingType,
      city: resolvedCity,
      subjects: subjectsArr,
    });

    // Retry if `subjects` column in DB expects text instead of text[]
    if (insertErr) {
      const { error: retryErr } = await db.from("institutes").insert({
        owner_id: user.id,
        name: resolvedInstituteName,
        join_code: finalJoinCode,
        coaching_type: resolvedCoachingType,
        city: resolvedCity,
        subjects: subjectsArr.join(", ") || null,
      });

      if (retryErr) {
        console.error(
          "[auth-role] Failed creating institute record:",
          retryErr.message,
        );
        return {
          success: false,
          isInstituteOwner: false,
          redirectTo: "/login",
          error:
            "Unable to initialize your coaching institute profile. Please try again.",
        };
      }
    }
  }

  // 2. Sync `public.profiles.role = 'institute'` and Auth Metadata
  if (admin) {
    await Promise.allSettled([
      Promise.resolve(
        admin.from("profiles").upsert(
          {
            id: user.id,
            full_name: resolvedName,
            class_name: resolvedInstituteName,
            role: "institute",
            student_sync_key: null,
          },
          { onConflict: "id" },
        ),
      ),
      admin.auth.admin.updateUserById(user.id, {
        app_metadata: {
          ...(user.app_metadata ?? {}),
          role: "institute",
        },
        user_metadata: {
          ...(user.user_metadata ?? {}),
          role: "institute",
          full_name: resolvedName,
          institute_name: resolvedInstituteName,
          coaching_type: resolvedCoachingType,
          city: resolvedCity,
        },
      }),
    ]);
  } else {
    await Promise.allSettled([
      Promise.resolve(
        supabase.from("profiles").upsert(
          {
            id: user.id,
            full_name: resolvedName,
            class_name: resolvedInstituteName,
            role: "institute",
            student_sync_key: null,
          },
          { onConflict: "id" },
        ),
      ),
      supabase.auth.updateUser({
        data: {
          role: "institute",
          full_name: resolvedName,
          institute_name: resolvedInstituteName,
          coaching_type: resolvedCoachingType,
          city: resolvedCity,
        },
      }),
    ]);
  }

  return {
    success: true,
    isInstituteOwner: true,
    redirectTo: "/institute/dashboard",
  };
}

/**
 * Resolves the signed-in user's portal role (`institutes` ownership, `profiles.role`,
 * and auth metadata), auto-provisions any missing institute row if metadata says
 * `'institute'`, and repairs stale role fields on login.
 */
export async function resolveAndSyncLoginRoleAction(): Promise<AuthRoleSyncResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      isInstituteOwner: false,
      redirectTo: "/login",
      error: "No active session found.",
    };
  }

  const resolved = await resolveAndSyncUserRole(user, supabase);

  // Self-heal: if user has role='institute' in metadata/profile but `institutes` row was missing, create it now
  if (resolved.isInstituteOwner) {
    await completeInstituteRegistrationAction();
  }

  return {
    success: true,
    isInstituteOwner: resolved.isInstituteOwner,
    redirectTo: resolved.targetHome,
  };
}

/**
 * Removes an abandoned, unverified (`email_confirmed_at IS NULL`) auth user
 * before a fresh signup attempt so users who closed the OTP screen earlier
 * are not blocked by "Account already exists".
 */
export async function cleanupUnverifiedSignupAction(
  email: string,
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return;

  const admin = tryCreateAdminClient();
  if (!admin) return;

  const { data: unverifiedUserId, error: rpcError } = await admin.rpc(
    "get_unverified_auth_user_id",
    { p_email: cleanEmail },
  );

  if (rpcError || typeof unverifiedUserId !== "string" || !unverifiedUserId) {
    return;
  }

  // Strictly verify account has never confirmed email or signed in before deleting
  const { data: userLookup } = await admin.auth.admin
    .getUserById(unverifiedUserId)
    .catch(() => ({ data: null }));

  const targetUser = userLookup?.user;
  if (
    targetUser &&
    !targetUser.email_confirmed_at &&
    !targetUser.last_sign_in_at
  ) {
    await admin.auth.admin.deleteUser(unverifiedUserId);
  }
}