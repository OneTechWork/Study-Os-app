/**
 * DST-safe timezone and date-key utilities ported from StudyOS web,
 * upgraded with Intl.DateTimeFormat caching and strict calendar-date validation.
 */

const WEEKDAY_TO_MONDAY_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let cached = partsFormatterCache.get(timeZone);
  if (!cached) {
    cached = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      hourCycle: "h23",
    });
    if (partsFormatterCache.size > 16) {
      const oldest = partsFormatterCache.keys().next().value;
      if (oldest) partsFormatterCache.delete(oldest);
    }
    partsFormatterCache.set(timeZone, cached);
  }
  return cached;
}

export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateKey: string; // YYYY-MM-DD
  mondayIndex: number; // 0 = Mon ... 6 = Sun
}

export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz || typeof tz !== "string") return false;
  const trimmed = tz.trim();
  if (!trimmed || trimmed.length > 80) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function resolveSafeTimeZone(preferred?: string | null): string {
  if (isValidTimeZone(preferred)) {
    return preferred.trim();
  }
  try {
    const systemTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (isValidTimeZone(systemTz)) return systemTz;
  } catch {
    // Fallback below
  }
  return "UTC";
}

/** Strict calendar validity check (rejects 2026-02-31, etc.). */
export function isValidDateKey(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, m - 1, d));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === m - 1 &&
    probe.getUTCDate() === d
  );
}

export function getZonedDateParts(
  date: Date,
  timeZone?: string | null,
): ZonedDateParts {
  const safeTz = resolveSafeTimeZone(timeZone);
  const parts = getPartsFormatter(safeTz).formatToParts(date);

  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let weekday = "Mon";

  for (const part of parts) {
    if (part.type === "year") year = Number(part.value);
    else if (part.type === "month") month = Number(part.value);
    else if (part.type === "day") day = Number(part.value);
    else if (part.type === "hour") hour = Number(part.value) % 24;
    else if (part.type === "minute") minute = Number(part.value);
    else if (part.type === "second") second = Number(part.value);
    else if (part.type === "weekday") weekday = part.value;
  }

  const dateKey = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey,
    mondayIndex: WEEKDAY_TO_MONDAY_INDEX[weekday] ?? 0,
  };
}

export function getDateKeyInTimeZone(
  date: Date,
  timeZone?: string | null,
): string {
  return getZonedDateParts(date, timeZone).dateKey;
}

export function getMondayIndexFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return 0;
  const noonUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return (noonUtc.getUTCDay() + 6) % 7;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDayAndMonthLabels(dateKey: string): {
  dayLabel: string;
  fullDateLabel: string;
} {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return { dayLabel: dateKey, fullDateLabel: dateKey };
  const noonUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return {
    dayLabel: noonUtc.toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }),
    fullDateLabel: noonUtc.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
  };
}

export function formatShortDate(dateKey: string): string {
  return getDayAndMonthLabels(dateKey).fullDateLabel;
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm) return "";
  const [hStr, mStr] = hhmm.slice(0, 5).split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const hr12 = h % 12 === 0 ? 12 : h % 12;
  return `${hr12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTimeHHMM(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function getTimeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = getZonedDateParts(instant, timeZone);
  const zonedAsUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const utcSecondsMs = Math.floor(instant.getTime() / 1000) * 1000;
  return zonedAsUtcMs - utcSecondsMs;
}

export function getStartOfDayUTCISO(
  dateKey: string,
  timeZone?: string | null,
): string {
  const safeTz = resolveSafeTimeZone(timeZone);
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return new Date().toISOString();

  const approxUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0);
  const offset1 = getTimeZoneOffsetMs(new Date(approxUtcMs), safeTz);
  const candidate1 = approxUtcMs - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(candidate1), safeTz);
  return new Date(approxUtcMs - offset2).toISOString();
}

export function getStartOfWeekInfo(
  now: Date,
  timeZone?: string | null,
): { mondayDateKey: string; weekStartUTCISO: string; weekStartMs: number } {
  const safeTz = resolveSafeTimeZone(timeZone);
  const parts = getZonedDateParts(now, safeTz);
  const mondayDateKey = addDaysToDateKey(parts.dateKey, -parts.mondayIndex);
  const weekStartUTCISO = getStartOfDayUTCISO(mondayDateKey, safeTz);
  return {
    mondayDateKey,
    weekStartUTCISO,
    weekStartMs: new Date(weekStartUTCISO).getTime(),
  };
}

export function getDaysDifferenceFromKeys(
  targetDateKey: string,
  baseDateKey: string,
): number {
  const [ty, tm, td] = targetDateKey.split("-").map(Number);
  const [by, bm, bd] = baseDateKey.split("-").map(Number);
  if (!ty || !tm || !td || !by || !bm || !bd) return 0;
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(by, bm - 1, bd)) / 86_400_000,
  );
}

export function formatDurationCompact(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatClockMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getTimeGreeting(hour: number): string {
  if (hour < 5) return "Late night grind";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "SO";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function normalizeTimeToHHMM(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.slice(0, 5);
}

export function getNextScheduledDayLabel(
  repeatDays: number[] | null | undefined,
  todayMondayIdx: number,
): string | null {
  if (!Array.isArray(repeatDays) || repeatDays.length === 0) return null;
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  for (let offset = 1; offset <= 7; offset += 1) {
    const idx = (todayMondayIdx + offset) % 7;
    if (repeatDays.includes(idx)) {
      return offset === 1 ? "Tomorrow" : labels[idx];
    }
  }
  return null;
}

export function formatRepeatDaysLabel(repeatDays: number[] | null | undefined): string {
  if (!Array.isArray(repeatDays) || repeatDays.length === 0) return "One-time";
  const sorted = Array.from(new Set(repeatDays.filter((d) => d >= 0 && d <= 6))).sort(
    (a, b) => a - b,
  );
  if (sorted.length === 7) return "Every Day";
  if (sorted.length === 6 && !sorted.includes(6)) return "Mon–Sat";
  if (sorted.length === 5 && sorted[0] === 0 && sorted[4] === 4) return "Mon–Fri";
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return sorted.map((d) => labels[d]).join(", ");
}

export function generateUuidV4(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
