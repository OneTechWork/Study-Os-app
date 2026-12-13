"use server";

import {
  disconnectInstituteAction as sharedDisconnectInstituteAction,
  rotateStudentSyncKeyAction,
} from "@/lib/actions/student-sync";

export async function regenerateStudentSyncKeyAction() {
  const res = await rotateStudentSyncKeyAction();
  if (!res.success || !res.syncKey) {
    return { error: res.error ?? "Could not generate new sync key." };
  }
  return { syncKey: res.syncKey };
}

export async function disconnectInstituteAction(linkId: string) {
  const res = await sharedDisconnectInstituteAction(linkId);
  if (!res.success) {
    return { error: res.error ?? "Unable to disconnect institute." };
  }
  return { success: true };
}
