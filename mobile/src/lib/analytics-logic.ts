import type {
  DailySeriesPoint,
  StudentProfile,
  StudyExam,
  StudySessionItem,
  StudySubject,
  StudyTask,
  SubjectBreakdownItem,
  TimetablePeriod,
  WorkspaceAnalytics,
} from "@/types";
import {
  addDaysToDateKey,
  getDateKeyInTimeZone,
  getDayAndMonthLabels,
  getDaysDifferenceFromKeys,
  getStartOfWeekInfo,
  resolveSafeTimeZone,
} from "./date-utils";
import {
  isRecurringTask,
  isTaskCompletedOnDate,
  isTaskOverdue,
  isTaskScheduledOnDay,
} from "./tasks-logic";

const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 } as const;

export function computeWorkspaceAnalytics(params: {
  profile: StudentProfile | null;
  subjects: StudySubject[];
  timetable: TimetablePeriod[];
  tasks: StudyTask[];
  exams: StudyExam[];
  sessions: StudySessionItem[];
  timeZone?: string | null;
  now?: Date;
}): WorkspaceAnalytics {
  const now = params.now ?? new Date();
  const safeTz = resolveSafeTimeZone(params.timeZone ?? params.profile?.timezone);
  const todayKey = getDateKeyInTimeZone(now, safeTz);
  const { mondayDateKey, weekStartMs } = getStartOfWeekInfo(now, safeTz);
  const todayMondayIdx = getDaysDifferenceFromKeys(todayKey, mondayDateKey);

  // Preserve 0.5h daily goal (fixes web audit Math.max(1, ...) bug!) + NaN guard
  const rawGoal = Number(params.profile?.dailyGoalHours);
  const dailyGoalHours =
    Number.isFinite(rawGoal) && rawGoal >= 0.5 && rawGoal <= 16 ? rawGoal : 5.0;

  let focusedTodayMinutes = 0;
  let focusedWeekMinutes = 0;
  let generalStudyMinutesThisWeek = 0;
  let totalFocusMinutesAllTime = 0;
  let totalSessionsCount = 0;
  let weeklySessionsCount = 0;

  const activeDateKeys = new Set<string>();
  const minutesByDateKey = new Map<string, number>();
  const sessionsByDateKey = new Map<string, number>();
  const weekMinutesBySubject = new Map<string, number>();
  const allTimeMinutesBySubject = new Map<string, number>();

  const nextWeekMondayKey = addDaysToDateKey(mondayDateKey, 7);

  for (const session of params.sessions) {
    const mins = Number(session.durationMinutes);
    if (!Number.isFinite(mins) || mins <= 0) continue;

    const startedDate = new Date(session.startedAt);
    const ms = startedDate.getTime();
    if (Number.isNaN(ms)) continue;

    const dateKey = getDateKeyInTimeZone(startedDate, safeTz);
    totalSessionsCount += 1;
    totalFocusMinutesAllTime += mins;
    activeDateKeys.add(dateKey);
    minutesByDateKey.set(dateKey, (minutesByDateKey.get(dateKey) ?? 0) + mins);
    sessionsByDateKey.set(dateKey, (sessionsByDateKey.get(dateKey) ?? 0) + 1);

    if (session.subjectId) {
      allTimeMinutesBySubject.set(
        session.subjectId,
        (allTimeMinutesBySubject.get(session.subjectId) ?? 0) + mins,
      );
    }

    if (dateKey === todayKey) {
      focusedTodayMinutes += mins;
    }

    // Strict current-week bounds (avoids future-dated sessions leaking into week KPI)
    if (ms >= weekStartMs && dateKey < nextWeekMondayKey) {
      focusedWeekMinutes += mins;
      weeklySessionsCount += 1;
      if (session.subjectId) {
        weekMinutesBySubject.set(
          session.subjectId,
          (weekMinutesBySubject.get(session.subjectId) ?? 0) + mins,
        );
      } else {
        generalStudyMinutesThisWeek += mins;
      }
    }
  }

  // Current streak (from today, or yesterday if today has no logged minutes yet)
  let studyStreakDays = 0;
  let cursorKey = activeDateKeys.has(todayKey)
    ? todayKey
    : addDaysToDateKey(todayKey, -1);
  while (activeDateKeys.has(cursorKey)) {
    studyStreakDays += 1;
    cursorKey = addDaysToDateKey(cursorKey, -1);
  }

  // Best all-time streak
  let bestStreakDays = studyStreakDays;
  if (activeDateKeys.size > 0) {
    const sortedKeys = Array.from(activeDateKeys).sort();
    let run = 1;
    for (let i = 1; i < sortedKeys.length; i += 1) {
      if (getDaysDifferenceFromKeys(sortedKeys[i], sortedKeys[i - 1]) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreakDays) bestStreakDays = run;
    }
  }

  const buildPoint = (dateKey: string): DailySeriesPoint => {
    const { dayLabel, fullDateLabel } = getDayAndMonthLabels(dateKey);
    const minutes = minutesByDateKey.get(dateKey) ?? 0;
    return {
      dateKey,
      dayLabel,
      fullDateLabel,
      minutes,
      hours: Number((minutes / 60).toFixed(2)),
      sessions: sessionsByDateKey.get(dateKey) ?? 0,
      targetHours: dailyGoalHours,
    };
  };

  const currentWeekDays: DailySeriesPoint[] = [];
  for (let i = 0; i < 7; i += 1) {
    currentWeekDays.push(buildPoint(addDaysToDateKey(mondayDateKey, i)));
  }

  const last14Days: DailySeriesPoint[] = [];
  for (let i = -13; i <= 0; i += 1) {
    last14Days.push(buildPoint(addDaysToDateKey(todayKey, i)));
  }

  const last90Days: DailySeriesPoint[] = [];
  let activeDaysLast90 = 0;
  for (let i = -89; i <= 0; i += 1) {
    const pt = buildPoint(addDaysToDateKey(todayKey, i));
    if (pt.minutes > 0) activeDaysLast90 += 1;
    last90Days.push(pt);
  }

  // Tasks summary (recurring counted for today only!)
  let pendingTasksCount = 0;
  let completedTasksCount = 0;
  let overdueTasksCount = 0;
  const actionablePending: StudyTask[] = [];

  for (const task of params.tasks) {
    const done = isTaskCompletedOnDate(task, todayKey);
    const recurring = isRecurringTask(task.repeatDays);
    if (recurring) {
      if (done) {
        completedTasksCount += 1;
      } else if (isTaskScheduledOnDay(task.repeatDays, todayMondayIdx)) {
        pendingTasksCount += 1;
        actionablePending.push(task);
      }
    } else if (done) {
      completedTasksCount += 1;
    } else {
      pendingTasksCount += 1;
      actionablePending.push(task);
      if (isTaskOverdue(task, todayKey)) {
        overdueTasksCount += 1;
      }
    }
  }

  actionablePending.sort((a, b) => {
    const aDue = isRecurringTask(a.repeatDays) ? todayKey : a.dueDate ?? "9999-12-31";
    const bDue = isRecurringTask(b.repeatDays) ? todayKey : b.dueDate ?? "9999-12-31";
    if (aDue !== bDue) return aDue.localeCompare(bDue);
    return (PRIORITY_WEIGHT[b.priority] ?? 2) - (PRIORITY_WEIGHT[a.priority] ?? 2);
  });

  // Exams summary
  const upcomingExams = params.exams
    .filter((exam) => exam.examDate >= todayKey)
    .sort((a, b) => {
      if (a.examDate !== b.examDate) return a.examDate.localeCompare(b.examDate);
      return (a.startTime || "99:99").localeCompare(b.startTime || "99:99");
    });

  const upcomingExamsCount = upcomingExams.length;
  const averageExamReadiness =
    upcomingExamsCount > 0
      ? Math.round(
          upcomingExams.reduce(
            (sum, e) => sum + Math.max(0, Math.min(100, e.readinessPercent)),
            0,
          ) / upcomingExamsCount,
        )
      : 0;

  // Subjects breakdown
  const subjectBreakdown: SubjectBreakdownItem[] = params.subjects.map((sub) => {
    const target = sub.targetHoursPerWeek > 0 ? sub.targetHoursPerWeek : 6;
    const weekMins = weekMinutesBySubject.get(sub.id) ?? 0;
    const totalMins = allTimeMinutesBySubject.get(sub.id) ?? 0;
    return {
      id: sub.id,
      name: sub.name,
      color: sub.color,
      code: sub.code,
      teacher: sub.teacher,
      targetHoursPerWeek: target,
      completedMinutesThisWeek: weekMins,
      completedHoursThisWeek: Number((weekMins / 60).toFixed(1)),
      completionPercent: Math.min(100, Math.round((weekMins / (target * 60)) * 100)),
      totalMinutesAllTime: totalMins,
    };
  });

  const weeklyTargetHours = Number(
    subjectBreakdown
      .reduce((sum, s) => sum + s.targetHoursPerWeek, 0)
      .toFixed(1),
  );

  const todayClasses = params.timetable
    .filter((slot) => slot.dayOfWeek === todayMondayIdx)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const averageSessionMinutes =
    totalSessionsCount > 0
      ? Math.round(totalFocusMinutesAllTime / totalSessionsCount)
      : 0;

  return {
    timeZone: safeTz,
    todayKey,
    todayMondayIdx,
    dailyGoalHours,
    weeklyTargetHours,
    focusedTodayMinutes,
    focusedWeekMinutes,
    generalStudyMinutesThisWeek,
    totalFocusMinutesAllTime,
    totalSessionsCount,
    weeklySessionsCount,
    averageSessionMinutes,
    studyStreakDays,
    bestStreakDays,
    activeDaysLast90,
    pendingTasksCount,
    completedTasksCount,
    overdueTasksCount,
    upcomingExamsCount,
    averageExamReadiness,
    currentWeekDays,
    last14Days,
    last90Days,
    subjectBreakdown,
    priorityTasks: actionablePending.slice(0, 6),
    upcomingExams,
    todayClasses,
  };
}
