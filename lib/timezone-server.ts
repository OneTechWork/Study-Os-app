import { cache } from "react";
import { cookies } from "next/headers";
import {
  STUDYOS_TIMEZONE_COOKIE,
  isValidTimeZone,
  resolveSafeTimeZone,
} from "@/lib/date-utils";

export const getServerRequestTimeZone = cache(async (
  fallback?: string | null,
): Promise<string> => {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(STUDYOS_TIMEZONE_COOKIE)?.value;
    if (raw) {
      const decoded = decodeURIComponent(raw);
      return resolveSafeTimeZone(decoded);
    }
  } catch {
    // Fallback if called outside request cookie context
  }
  return resolveSafeTimeZone(fallback);
});

/**
 * Resolves an institute teacher's effective timezone consistently across
 * server queries: profile timezone -> synced browser cookie -> Asia/Kolkata.
 */
export const getInstituteRequestTimeZone = cache(async (
  profileTimeZone?: string | null,
): Promise<string> => {
  if (isValidTimeZone(profileTimeZone)) {
    return profileTimeZone.trim();
  }
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(STUDYOS_TIMEZONE_COOKIE)?.value;
    if (raw) {
      const decoded = decodeURIComponent(raw);
      if (isValidTimeZone(decoded)) return decoded.trim();
    }
  } catch {
    // Fallback outside request context
  }
  return "Asia/Kolkata";
});
