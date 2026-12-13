import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isWebPushConfigured } from "./send-push";

export interface InstitutePushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export interface InstitutePushResult {
  sentCount: number;
  attemptedCount: number;
}

/**
 * Delivers a Web Push lock-screen notification concurrently to all active browser
 * subscriptions belonging to the targeted student IDs, cleaning up 404/410 rows.
 * Fails gracefully when VAPID keys are not configured.
 */
export async function sendInstitutePushToStudents(
  admin: SupabaseClient,
  studentIds: string[],
  payload: InstitutePushPayload,
): Promise<InstitutePushResult> {
  const uniqueStudentIds = Array.from(
    new Set(studentIds.filter((id) => typeof id === "string" && id.length > 0)),
  );

  if (uniqueStudentIds.length === 0) {
    return { sentCount: 0, attemptedCount: 0 };
  }

  if (!isWebPushConfigured()) {
    return { sentCount: 0, attemptedCount: 0 };
  }

  const subscriptions: Array<{
    id: string;
    user_id: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }> = [];

  for (let i = 0; i < uniqueStudentIds.length; i += 150) {
    const chunk = uniqueStudentIds.slice(i, i + 150);
    const { data, error } = await admin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth")
      .in("user_id", chunk);

    if (error) {
      console.error(
        "[institute-push] Failed loading subscriptions:",
        error.message,
      );
      return { sentCount: 0, attemptedCount: 0 };
    }
    if (data && data.length > 0) {
      subscriptions.push(...data);
    }
  }

  if (subscriptions.length === 0) {
    return { sentCount: 0, attemptedCount: 0 };
  }

  const serializedPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/dashboard",
    tag: payload.tag || `studyos-institute-${Date.now()}`,
  });

  const expiredSubscriptionIds: string[] = [];
  let sentCount = 0;

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          serializedPayload,
        );
        sentCount += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredSubscriptionIds.push(sub.id);
        }
      }
    }),
  );

  if (expiredSubscriptionIds.length > 0) {
    await admin
      .from("push_subscriptions")
      .delete()
      .in("id", expiredSubscriptionIds);
  }

  return {
    sentCount,
    attemptedCount: subscriptions.length,
  };
}
