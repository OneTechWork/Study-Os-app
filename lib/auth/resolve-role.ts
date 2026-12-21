import type { SupabaseClient, User } from "@supabase/supabase-js";
import { tryCreateAdminClient } from "@/lib/supabase/admin";

export interface ResolvedUserRole {
  isInstituteOwner: boolean;
  role: "institute" | "student";
  targetHome: "/institute/dashboard" | "/dashboard";
}

/**
 * Resolves whether `user` owns a coaching institute (`public.institutes`),
 * holds `role = 'institute'` in `public.profiles`, or carries `'institute'` in
 * user/app metadata. When service-role credentials are available and any role
 * field drifted out of sync, it self-heals `public.profiles.role` and auth
 * metadata automatically so future logins stay consistent.
 */
export async function resolveAndSyncUserRole(
  user: User,
  clientFallback?: SupabaseClient,
): Promise<ResolvedUserRole> {
  if (
    user.app_metadata?.role === "institute" &&
    user.user_metadata?.role === "institute"
  ) {
    return {
      isInstituteOwner: true,
      role: "institute",
      targetHome: "/institute/dashboard",
    };
  }

  const admin = tryCreateAdminClient();
  const db = admin ?? clientFallback;

  let hasInstituteRow = false;
  let profileRole: string | null = null;

  if (db) {
    const [{ data: instituteRow }, { data: profileRow }] = await Promise.all([
      db
        .from("institutes")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle(),
      db.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    ]);

    hasInstituteRow = Boolean(instituteRow);
    profileRole =
      typeof profileRow?.role === "string" ? profileRow.role : null;
  }

  const isInstituteOwner =
    hasInstituteRow ||
    profileRole === "institute" ||
    user.user_metadata?.role === "institute" ||
    user.app_metadata?.role === "institute";

  if (admin && isInstituteOwner) {
    const repairOps: Promise<unknown>[] = [];

    if (profileRole !== "institute") {
      if (profileRole === null) {
        const resolvedName =
          typeof user.user_metadata?.full_name === "string" &&
          user.user_metadata.full_name.trim()
            ? user.user_metadata.full_name.trim()
            : (user.email?.split("@")[0] ?? "Teacher");

        repairOps.push(
          Promise.resolve(
            admin.from("profiles").upsert(
              {
                id: user.id,
                full_name: resolvedName,
                role: "institute",
                student_sync_key: null,
              },
              { onConflict: "id" },
            ),
          ),
        );
      } else {
        repairOps.push(
          Promise.resolve(
            admin
              .from("profiles")
              .update({ role: "institute" })
              .eq("id", user.id),
          ),
        );
      }
    }

    if (
      user.app_metadata?.role !== "institute" ||
      user.user_metadata?.role !== "institute"
    ) {
      repairOps.push(
        Promise.resolve(
          admin.auth.admin.updateUserById(user.id, {
            app_metadata: {
              ...(user.app_metadata ?? {}),
              role: "institute",
            },
            user_metadata: {
              ...(user.user_metadata ?? {}),
              role: "institute",
            },
          }),
        ),
      );
    }

    if (repairOps.length > 0) {
      await Promise.allSettled(repairOps);
    }
  }

  return {
    isInstituteOwner,
    role: isInstituteOwner ? "institute" : "student",
    targetHome: isInstituteOwner ? "/institute/dashboard" : "/dashboard",
  };
}
