import type { SubjectColor, TaskPriority, TaskStatus } from "./index";

export interface ProfileRow {
  id: string;
  full_name: string;
  class_name: string | null;
  school_name?: string | null;
  stream_or_board?: string | null;
  academic_year?: string | null;
  bio?: string | null;
  avatar_color?: SubjectColor | null;
  daily_goal_hours?: number | null;
  default_focus_minutes?: number | null;
  default_break_minutes?: number | null;
  strict_lockdown_default?: boolean | null;
  alarm_sound_enabled?: boolean | null;
  exam_alert_days?: number | null;
  default_period_minutes?: number | null;
  timezone?: string | null;
  role?: "student" | "institute";
  student_sync_key?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubjectRow {
  id: string;
  user_id: string;
  name: string;
  color: SubjectColor;
  code: string | null;
  teacher: string | null;
  target_hours_per_week: number;
  created_at: string;
}

export interface TimetableRow {
  id: string;
  user_id: string;
  subject_id: string;
  day_of_week: number; // 0 = Monday ... 6 = Sunday
  start_time: string; // HH:MM:SS or HH:MM
  end_time: string; // HH:MM:SS or HH:MM
  topic: string | null;
  room: string | null;
  batch_id?: string | null;
  institute_batch_id?: string | null;
  created_at: string;
}

export interface TaskRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  repeat_days?: number[] | null;
  last_completed_date?: string | null;
  broadcast_id?: string | null;
  institute_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExamRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  exam_date: string;
  start_time: string | null;
  room: string | null;
  syllabus_notes: string | null;
  readiness_percent: number;
  broadcast_id?: string | null;
  institute_name?: string | null;
  created_at: string;
}

export interface StudySessionRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  duration_minutes: number;
  started_at: string;
  completed_at: string | null;
  created_at: string;
}

export interface UserNotificationRow {
  id: string;
  user_id: string;
  title: string;
  body: string;
  category: string;
  url: string;
  dedupe_key: string | null;
  is_read: boolean;
  push_sent_at?: string | null;
  created_at: string;
}

export interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  timezone: string | null;
  created_at: string;
  updated_at?: string;
}

export interface InstituteRow {
  id: string;
  owner_id: string;
  name: string;
  join_code: string;
  coaching_type: string;
  city: string | null;
  subjects: string[];
  created_at: string;
  updated_at: string;
}

export interface InstituteBatchRow {
  id: string;
  institute_id: string;
  name: string;
  subject_name: string;
  color: SubjectColor;
  repeat_days: number[];
  start_time: string;
  end_time: string;
  room: string | null;
  created_at: string;
}

export interface InstituteStudentRow {
  id: string;
  institute_id: string;
  student_id: string;
  roll_no: string | null;
  status: "active" | "pending" | "removed";
  connected_via: "sync_key" | "invite_link" | "email";
  joined_at: string;
}

export interface BatchEnrollmentRow {
  id: string;
  batch_id: string;
  student_id: string;
  enrolled_at: string;
}

export interface InstituteBroadcastRow {
  id: string;
  institute_id: string;
  batch_id: string | null;
  target_mode: "all" | "batch" | "selected";
  target_student_ids: string[];
  type: "homework" | "routine" | "test" | "notice";
  title: string;
  description: string | null;
  subject_name: string | null;
  priority: TaskPriority;
  due_date: string | null;
  repeat_days: number[] | null;
  exam_date: string | null;
  start_time: string | null;
  room: string | null;
  syllabus_chapters: unknown;
  created_at: string;
}

export interface BroadcastStudentLinkRow {
  id: string;
  broadcast_id: string;
  student_id: string;
  linked_task_id: string | null;
  linked_exam_id: string | null;
  status: "pending" | "completed";
  readiness_percent: number;
  completed_at: string | null;
}
