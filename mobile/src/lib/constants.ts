import type { TaskPriority, TaskStatus } from "../types";

export const DAYS_OF_WEEK: ReadonlyArray<{
  index: number;
  short: string;
  single: string;
  full: string;
}> = [
  { index: 0, short: "Mon", single: "M", full: "Monday" },
  { index: 1, short: "Tue", single: "T", full: "Tuesday" },
  { index: 2, short: "Wed", single: "W", full: "Wednesday" },
  { index: 3, short: "Thu", single: "T", full: "Thursday" },
  { index: 4, short: "Fri", single: "F", full: "Friday" },
  { index: 5, short: "Sat", single: "S", full: "Saturday" },
  { index: 6, short: "Sun", single: "S", full: "Sunday" },
];

export const TASK_PRIORITIES: ReadonlyArray<{
  value: TaskPriority;
  label: string;
}> = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export const TASK_STATUSES: ReadonlyArray<{
  value: TaskStatus;
  label: string;
}> = [
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
];

export interface FocusPreset {
  id: "pomodoro" | "deep" | "sprint" | "break";
  label: string;
  minutes: number;
  isBreak: boolean;
  description: string;
}

export const FOCUS_PRESETS: ReadonlyArray<FocusPreset> = [
  {
    id: "pomodoro",
    label: "Pomodoro",
    minutes: 25,
    isBreak: false,
    description: "25 min focused study block",
  },
  {
    id: "deep",
    label: "Deep Work",
    minutes: 50,
    isBreak: false,
    description: "50 min uninterrupted solving",
  },
  {
    id: "sprint",
    label: "Quick Sprint",
    minutes: 15,
    isBreak: false,
    description: "15 min rapid revision",
  },
  {
    id: "break",
    label: "Short Break",
    minutes: 5,
    isBreak: true,
    description: "5 min recovery (not logged)",
  },
];

export const FOCUS_DURATION_OPTIONS: ReadonlyArray<number> = [15, 25, 45, 50, 60];
export const BREAK_DURATION_OPTIONS: ReadonlyArray<number> = [5, 10, 15];
export const EXAM_ALERT_DAY_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 3, label: "3 Days Before" },
  { value: 7, label: "7 Days Before" },
  { value: 14, label: "14 Days Before" },
];
export const PERIOD_DURATION_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 45, label: "45 min" },
  { value: 60, label: "60 min" },
  { value: 90, label: "90 min" },
];
export const SMART_PLAN_HOURS_OPTIONS: ReadonlyArray<number> = [1, 2, 3, 4, 6];

export const DEFAULT_ACADEMIC_YEAR = "2026–27";
export const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const STUDYOS_WEB_URL =
  process.env.EXPO_PUBLIC_WEB_URL?.trim().replace(/\/+$/, "") ||
  "https://study-os-web-app.vercel.app";
