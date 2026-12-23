import {
  addDaysToDateKey,
  getDateKeyInTimeZone,
  getStartOfDayUTCISO,
} from "./date-utils";

export interface SessionDayChunk {
  started_at: string;
  duration_minutes: number;
}

/**
 * Splits a study session spanning local midnight across separate calendar days
 * (max 7 chunks) so daily logs, streaks, and heatmaps remain exact.
 */
export function splitSessionAcrossMidnights(
  startMs: number,
  totalDurationMinutes: number,
  timeZone: string,
): SessionDayChunk[] {
  const chunks: SessionDayChunk[] = [];
  let cursorMs = startMs;
  let remainingMins = Math.max(1, Math.round(totalDurationMinutes));

  while (remainingMins > 0 && chunks.length < 7) {
    const cursorDayKey = getDateKeyInTimeZone(new Date(cursorMs), timeZone);
    const nextDayKey = addDaysToDateKey(cursorDayKey, 1);
    const nextMidnightISO = getStartOfDayUTCISO(nextDayKey, timeZone);
    const nextMidnightMs = new Date(nextMidnightISO).getTime();

    if (Number.isNaN(nextMidnightMs) || nextMidnightMs <= cursorMs) {
      chunks.push({
        started_at: new Date(cursorMs).toISOString(),
        duration_minutes: remainingMins,
      });
      remainingMins = 0;
      break;
    }

    const minsUntilMidnight = Math.max(
      0,
      Math.floor((nextMidnightMs - cursorMs) / 60_000),
    );

    if (remainingMins <= minsUntilMidnight) {
      chunks.push({
        started_at: new Date(cursorMs).toISOString(),
        duration_minutes: remainingMins,
      });
      remainingMins = 0;
      break;
    }

    if (minsUntilMidnight >= 1) {
      chunks.push({
        started_at: new Date(cursorMs).toISOString(),
        duration_minutes: minsUntilMidnight,
      });
      remainingMins -= minsUntilMidnight;
    }

    cursorMs = nextMidnightMs;
  }

  if (remainingMins > 0) {
    chunks.push({
      started_at: new Date(cursorMs).toISOString(),
      duration_minutes: remainingMins,
    });
  }

  return chunks;
}
