import type {
  SmartPlanBlock,
  StudyExam,
  StudyTask,
  SubjectBreakdownItem,
  SubjectColor,
} from "@/types";
import {
  getDaysDifferenceFromKeys,
  minutesToTimeHHMM,
  formatTime12h,
} from "./date-utils";
import {
  isRecurringTask,
  isTaskCompletedOnDate,
  isTaskScheduledOnDay,
} from "./tasks-logic";

interface Candidate {
  key: string;
  title: string;
  subjectId: string | null;
  subjectName: string;
  color: SubjectColor;
  durationMinutes: number;
  reason: string;
  score: number;
  kind: "exam" | "task" | "subject" | "general";
}

function deterministicJitter(seed: number, salt: string): number {
  let hash = seed * 31 + 17;
  for (let i = 0; i < salt.length; i += 1) {
    hash = (hash * 31 + salt.charCodeAt(i)) | 0;
  }
  const normalized = (Math.abs(hash) % 1000) / 1000;
  return (normalized - 0.5) * 90; // ±45 points
}

export function generateSmartPlan(params: {
  availableHours: number;
  shuffleSeed: number;
  todayKey: string;
  todayMondayIdx: number;
  startMinutesFromMidnight: number;
  subjects: SubjectBreakdownItem[];
  tasks: StudyTask[];
  exams: StudyExam[];
}): SmartPlanBlock[] {
  const budgetMins = Math.max(30, Math.round(params.availableHours * 60));
  const subjectById = new Map(params.subjects.map((s) => [s.id, s]));
  const candidates: Candidate[] = [];

  // 1. Upcoming Exams
  for (const exam of params.exams) {
    const daysLeft = getDaysDifferenceFromKeys(exam.examDate, params.todayKey);
    if (daysLeft < 0) continue;
    const sub = exam.subjectId ? subjectById.get(exam.subjectId) : undefined;
    const score =
      120 +
      Math.max(0, 14 - daysLeft) * 8 +
      Math.max(10, 100 - exam.readinessPercent);
    candidates.push({
      key: `exam-${exam.id}`,
      title: `Revise: ${exam.title}`,
      subjectId: exam.subjectId,
      subjectName: sub?.name ?? "General Study",
      color: sub?.color ?? "violet",
      durationMinutes: 45,
      reason:
        daysLeft === 0
          ? `Exam today · ${exam.readinessPercent}% ready`
          : `Exam in ${daysLeft}d · ${exam.readinessPercent}% ready`,
      score,
      kind: "exam",
    });
  }

  // 2. Pending / Overdue / Today Tasks
  for (const task of params.tasks) {
    if (isTaskCompletedOnDate(task, params.todayKey)) continue;
    const recurring = isRecurringTask(task.repeatDays);
    if (recurring && !isTaskScheduledOnDay(task.repeatDays, params.todayMondayIdx)) {
      continue;
    }
    const sub = task.subjectId ? subjectById.get(task.subjectId) : undefined;
    const base =
      task.priority === "high" ? 115 : task.priority === "medium" ? 85 : 60;
    let urgency = 0;
    let reason = `${task.priority.toUpperCase()} priority task`;
    if (recurring) {
      urgency = 40;
      reason = "Scheduled daily routine";
    } else if (task.dueDate && task.dueDate < params.todayKey) {
      urgency = 55;
      reason = "Overdue task";
    } else if (task.dueDate === params.todayKey) {
      urgency = 40;
      reason = "Due today";
    }
    candidates.push({
      key: `task-${task.id}`,
      title: task.title,
      subjectId: task.subjectId,
      subjectName: sub?.name ?? "General Study",
      color: sub?.color ?? "cyan",
      durationMinutes: task.priority === "high" ? 45 : 30,
      reason,
      score: base + urgency,
      kind: "task",
    });
  }

  // 3. Lagging Subjects
  for (const sub of params.subjects) {
    const lagRatio = Math.max(0, 1 - sub.completionPercent / 100);
    if (lagRatio <= 0.05) continue;
    candidates.push({
      key: `sub-${sub.id}`,
      title: `${sub.name} Deep Practice`,
      subjectId: sub.id,
      subjectName: sub.name,
      color: sub.color,
      durationMinutes: 45,
      reason: `${sub.completedHoursThisWeek}h / ${sub.targetHoursPerWeek}h weekly goal`,
      score: 50 + Math.round(lagRatio * 65),
      kind: "subject",
    });
  }

  if (candidates.length === 0) {
    candidates.push(
      {
        key: "gen-1",
        title: "Concept Consolidation & Notes",
        subjectId: null,
        subjectName: "General Study",
        color: "violet",
        durationMinutes: 45,
        reason: "Core study block",
        score: 80,
        kind: "general",
      },
      {
        key: "gen-2",
        title: "Active Recall & Practice Quiz",
        subjectId: null,
        subjectName: "General Study",
        color: "cyan",
        durationMinutes: 30,
        reason: "Reinforce memory",
        score: 65,
        kind: "general",
      },
    );
  }

  const ranked = candidates
    .map((c) => ({
      ...c,
      finalScore:
        c.score +
        (params.shuffleSeed > 0 ? deterministicJitter(params.shuffleSeed, c.key) : 0),
    }))
    .sort((a, b) => b.finalScore - a.finalScore);

  const blocks: SmartPlanBlock[] = [];
  let remaining = budgetMins;
  let cursorClock = params.startMinutesFromMidnight;
  let idx = 0;

  while (remaining >= 20 && blocks.length < 12) {
    const item = ranked[idx % ranked.length];
    idx += 1;

    const blockMins = Math.min(item.durationMinutes, remaining);
    const startLabel = formatTime12h(minutesToTimeHHMM(cursorClock));
    const endLabel = formatTime12h(minutesToTimeHHMM(cursorClock + blockMins));

    blocks.push({
      id: `${item.key}-${idx}`,
      title: item.title,
      subjectId: item.subjectId,
      subjectName: item.subjectName,
      color: item.color,
      durationMinutes: blockMins,
      startTimeLabel: startLabel,
      endTimeLabel: endLabel,
      reason: item.reason,
      kind: item.kind,
    });

    cursorClock += blockMins;
    remaining -= blockMins;

    // Add 10m break only if >= 15m remains after break
    if (remaining >= 25 && blocks.length < 11) {
      const bStart = formatTime12h(minutesToTimeHHMM(cursorClock));
      const bEnd = formatTime12h(minutesToTimeHHMM(cursorClock + 10));
      blocks.push({
        id: `break-${idx}`,
        title: "Recovery Break",
        subjectId: null,
        subjectName: "Rest",
        color: "emerald",
        durationMinutes: 10,
        startTimeLabel: bStart,
        endTimeLabel: bEnd,
        reason: "Hydrate & stretch",
        kind: "break",
      });
      cursorClock += 10;
      remaining -= 10;
    }
  }

  return blocks;
}
