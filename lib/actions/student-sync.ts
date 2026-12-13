"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";
import { cleanupStudentInstituteMembership } from "@/lib/institute/sync-helpers";

export interface SyncActionResult {
  success: boolean;
  error?: string;
  message?: string;
  syncKey?: string;
}

export async function rotateStudentSyncKeyAction(): Promise<SyncActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "Session expired. Please sign in again." };
  }

  const { data: generatedKey, error: rpcError } = await supabase.rpc(
    "generate_studyos_code",
    { p_prefix: "SOS", p_len: 7 },
  );

  if (rpcError || typeof generatedKey !== "string") {
    return {
      success: false,
      error: "Unable to generate a new Sync Key right now.",
    };
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ student_sync_key: generatedKey })
    .eq("id", user.id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  revalidatePath("/settings");
  return {
    success: true,
    syncKey: generatedKey,
    message: "New Student Sync Key generated. Previous key is now invalid.",
  };
}

export async function disconnectInstituteAction(
  linkId: string,
): Promise<SyncActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "Session expired. Please sign in again." };
  }

  const dbClient = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { data: linkRow, error: linkError } = await dbClient
    .from("institute_students")
    .select("id, institute_id")
    .eq("id", linkId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (linkError) {
    return { success: false, error: linkError.message };
  }

  if (!linkRow) {
    return { success: false, error: "Connected institute record not found." };
  }

  const cleanupRes = await cleanupStudentInstituteMembership(dbClient, {
    studentId: user.id,
    instituteId: String(linkRow.institute_id),
    linkId: String(linkRow.id),
  });

  if (!cleanupRes.success) {
    return {
      success: false,
      error: cleanupRes.error ?? "Failed disconnecting from institute.",
    };
  }

  revalidatePath("/settings");
  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  revalidatePath("/exams");
  revalidatePath("/institute/dashboard");
  revalidatePath("/institute/students");
  revalidatePath("/institute/batches");

  return {
    success: true,
    message: "Disconnected from institute and cleared coaching schedule.",
  };
}
