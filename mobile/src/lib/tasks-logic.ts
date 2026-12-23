import type { StudyTask, TaskPriority, TaskStatus } from "@/types";
import { getMondayIndexFromDateKey, isValidDateKey } from "./date-utils";

export function isRecurringTask(repeatDays?: number[] | null): boolean {
  return Array.isArray(repeatDays) && repeatDays.length > 0;
}

export function sanitizeRepeatDays(raw?: number[] | null): number[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const cleaned = Array.from(
    new Set(
      raw
        .map((d) => Math.trunc(Number(d)))
        .filter((d) => Number.isFinite(d) && d >= 0 && d <= 6),
    ),
  ).sort((a, b) => a - b);
  return cleaned.length > 0 ? cleaned : null;
}

export function isTaskScheduledOnDay(
  repeatDays: number[] | null | undefined,
  mondayIndex: number,
): boolean {
  if (!isRecurringTask(repeatDays)) return true;
  return repeatDays!.includes(mondayIndex);
}

export function isTaskCompletedOnDate(
  task: Pick<StudyTask, "status" | "repeatDays" | "lastCompletedDate">,
  todayKey: string,
): boolean {
  if (isRecurringTask(task.repeatDays)) {
    return task.lastCompletedDate === todayKey;
  }
  return task.status === "completed";
}

export function isTaskOverdue(task: StudyTask, todayKey: string): boolean {
  if (isRecurringTask(task.repeatDays)) return false;
  if (task.status === "completed") return false;
  return Boolean(task.dueDate && task.dueDate < todayKey);
}

export interface TaskValidationInput {
  title: string;
  description?: string;
  subjectId?: string | null;
  dueDate?: string | null;
  priority: TaskPriority;
  status?: TaskStatus;
  repeatDays?: number[] | null;
  preserveLastCompletedDate?: string | null;
  todayKey: string;
}

export interface ValidatedTaskPayload {
  title: string;
  description: string | null;
  subject_id: string | null;
  due_date: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  repeat_days: number[] | null;
  last_completed_date: string | null;
}

export function validateAndBuildTaskPayload(
  input: TaskValidationInput,
): { ok: true; payload: ValidatedTaskPayload } | { ok: false; error: string } {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 140) {
    return {
      ok: false,
      error: "Task title must be between 2 and 140 characters.",
    };
  }

  const description = (input.description ?? "").trim();
  if (description.length > 1000) {
    return {
      ok: false,
      error: "Description cannot exceed 1,000 characters.",
    };
  }

  const priority: TaskPriority =
    input.priority === "low" || input.priority === "high"
      ? input.priority
      : "medium";

  const repeatDays = sanitizeRepeatDays(input.repeatDays);
  const todayIdx = getMondayIndexFromDateKey(input.todayKey);

  if (repeatDays) {
    // Recurring tasks always stay status="pending" so bulk clear never deletes them.
    // Preserve existing today's completion when editing metadata (fixes web audit bug!).
    let lastCompletedDate: string | null = null;
    if (input.status === "completed") {
      if (repeatDays.includes(todayIdx)) {
        lastCompletedDate = input.todayKey;
      }
    } else if (
      input.preserveLastCompletedDate === input.todayKey &&
      repeatDays.includes(todayIdx)
    ) {
      lastCompletedDate = input.todayKey;
    }

    return {
      ok: true,
      payload: {
        title,
        description: description || null,
        subject_id: input.subjectId || null,
        due_date: null,
        priority,
        status: "pending",
        repeat_days: repeatDays,
        last_completed_date: lastCompletedDate,
      },
    };
  }

  const dueDate = input.dueDate?.trim() || null;
  if (dueDate && !isValidDateKey(dueDate)) {
    return {
      ok: false,
      error: "Please select a valid due date (YYYY-MM-DD).",
    };
  }

  return {
    ok: true,
    payload: {
      title,
      description: description || null,
      subject_id: input.subjectId || null,
      due_date: dueDate,
      priority,
      status: input.status === "completed" ? "completed" : "pending",
      repeat_days: null,
      last_completed_date: null,
    },
  };
}
