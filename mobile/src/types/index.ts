import type { SubjectColor } from "../theme/tokens";

export type { SubjectColor };

export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "completed";

export interface ActionResult<T = undefined> {
  success: boolean;
  error?: string;
  data?: T;
}

export interface ConnectedInstituteSummary {
  id: string;
  instituteId: string;
  instituteName: string;
  city: string | null;
  rollNo: string | null;
  joinedAt: string;
}

export interface StudentProfile {
  id: string;
  email: string;
  emailConfirmedAt: string | null;
  fullName: string;
  className: string;
  schoolName: string;
  streamOrBoard: string;
  academicYear: string;
  bio: string;
  avatarColor: SubjectColor;
  dailyGoalHours: number;
  defaultFocusMinutes: number;
  defaultBreakMinutes: number;
  strictLockdownDefault: boolean;
  alarmSoundEnabled: boolean;
  examAlertDays: number;
  defaultPeriodMinutes: number;
  timezone: string | null;
  role: "student" | "institute";
  studentSyncKey: string | null;
  connectedInstitutes: ConnectedInstituteSummary[];
  createdAt: string;
}

export interface StudySubject {
  id: string;
  name: string;
  code: string;
  color: SubjectColor;
  teacher: string;
  targetHoursPerWeek: number;
  completedHoursThisWeek: number;
  createdAt: string;
}

export interface TimetablePeriod {
  id: string;
  subjectId: string;
  dayOfWeek: number; // 0 = Monday ... 6 = Sunday
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  topic: string;
  room: string;
  batchId: string | null;
  instituteBatchId: string | null;
}

export interface StudyTask {
  id: string;
  subjectId: string | null;
  title: string;
  description: string;
  dueDate: string | null; // YYYY-MM-DD
  priority: TaskPriority;
  status: TaskStatus;
  repeatDays: number[] | null; // 0 = Mon ... 6 = Sun
  lastCompletedDate: string | null; // YYYY-MM-DD
  broadcastId: string | null;
  instituteName: string | null;
  createdAt: string;
}

export interface SyllabusChapter {
  id: string;
  title: string;
  done: boolean;
}

export interface ParsedExamSyllabus {
  notes: string;
  chapters: SyllabusChapter[];
  hasStructuredFormat: boolean;
}

export interface StudyExam {
  id: string;
  subjectId: string | null;
  title: string;
  examDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM or ""
  room: string;
  syllabusNotes: string;
  readinessPercent: number;
  broadcastId: string | null;
  instituteName: string | null;
  createdAt: string;
}

export interface StudySessionItem {
  id: string;
  subjectId: string | null;
  durationMinutes: number;
  startedAt: string; // ISO
  completedAt: string | null;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  category: string;
  url: string;
  dedupeKey: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface DailySeriesPoint {
  dateKey: string;
  dayLabel: string;
  fullDateLabel: string;
  minutes: number;
  hours: number;
  sessions: number;
  targetHours: number;
}

export interface SubjectBreakdownItem {
  id: string;
  name: string;
  color: SubjectColor;
  code: string;
  teacher: string;
  targetHoursPerWeek: number;
  completedMinutesThisWeek: number;
  completedHoursThisWeek: number;
  completionPercent: number;
  totalMinutesAllTime: number;
}

export interface WorkspaceAnalytics {
  timeZone: string;
  todayKey: string;
  todayMondayIdx: number;
  dailyGoalHours: number;
  weeklyTargetHours: number;
  focusedTodayMinutes: number;
  focusedWeekMinutes: number;
  generalStudyMinutesThisWeek: number;
  totalFocusMinutesAllTime: number;
  totalSessionsCount: number;
  weeklySessionsCount: number;
  averageSessionMinutes: number;
  studyStreakDays: number;
  bestStreakDays: number;
  activeDaysLast90: number;
  pendingTasksCount: number;
  completedTasksCount: number;
  overdueTasksCount: number;
  upcomingExamsCount: number;
  averageExamReadiness: number;
  currentWeekDays: DailySeriesPoint[];
  last14Days: DailySeriesPoint[];
  last90Days: DailySeriesPoint[];
  subjectBreakdown: SubjectBreakdownItem[];
  priorityTasks: StudyTask[];
  upcomingExams: StudyExam[];
  todayClasses: TimetablePeriod[];
}

export type VaultCategory = "formula" | "concept" | "mistake";

export interface VaultItem {
  id: string;
  subjectId: string | null;
  subjectName: string;
  category: VaultCategory;
  front: string;
  back: string;
  mastered: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveFocusSnapshot {
  isRunning: boolean;
  isPaused: boolean;
  isBreak: boolean;
  strictMode: boolean;
  presetId: "pomodoro" | "deep" | "sprint" | "break" | "custom";
  plannedSeconds: number;
  remainingSeconds: number;
  endTimestampMs: number | null;
  sessionStartIso: string;
  subjectId: string | null;
  goalNote: string;
  strikes: number;
  savedAtMs: number;
}

export interface InstitutePreviewBatch {
  id: string;
  name: string;
  subjectName: string;
  color: SubjectColor;
  repeatDays: number[];
  startTime: string;
  endTime: string;
  room: string | null;
}

export interface InstitutePreview {
  id: string;
  name: string;
  joinCode: string;
  coachingType: string;
  city: string | null;
  subjects: string[];
  linkStatus: "active" | "pending" | "removed" | null;
  batches: InstitutePreviewBatch[];
}

export interface SmartPlanBlock {
  id: string;
  title: string;
  subjectId: string | null;
  subjectName: string;
  color: SubjectColor;
  durationMinutes: number;
  startTimeLabel: string;
  endTimeLabel: string;
  reason: string;
  kind: "exam" | "task" | "subject" | "general" | "break";
}
