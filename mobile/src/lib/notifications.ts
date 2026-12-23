import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type {
  StudentProfile,
  StudyExam,
  StudySubject,
  StudyTask,
  TimetablePeriod,
} from "@/types";
import {
  getDateKeyInTimeZone,
  getDaysDifferenceFromKeys,
  getZonedDateParts,
  timeToMinutes,
} from "./date-utils";
import {
  isRecurringTask,
  isTaskCompletedOnDate,
  isTaskScheduledOnDay,
} from "./tasks-logic";

const CHANNEL_REMINDERS = "studyos-reminders";
const CHANNEL_FOCUS_ALARM = "studyos-focus-alarm";
const FOCUS_ALARM_ID = "studyos-active-focus-alarm";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function configureNotificationChannels(): Promise<void> {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync(CHANNEL_REMINDERS, {
    name: "Study Reminders",
    description: "Exam countdowns, classes, tasks, and evening study goal alerts.",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 220, 120, 220],
    lightColor: "#8B5CF6",
  });

  await Notifications.setNotificationChannelAsync(CHANNEL_FOCUS_ALARM, {
    name: "Focus Timer Alarm",
    description: "Alerts when a Focus or break session completes.",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 400, 180, 400, 180, 600],
    lightColor: "#22D3EE",
    sound: "focus_alarm.wav",
  });
}

export async function getNotificationPermissionGranted(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted";
}

export async function requestNotificationPermission(): Promise<boolean> {
  await configureNotificationChannels();
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

export async function scheduleFocusCompletionNotification(params: {
  secondsFromNow: number;
  isBreak: boolean;
  subjectName: string;
}): Promise<void> {
  try {
    await cancelFocusCompletionNotification();
    if (params.secondsFromNow < 2) return;
    const granted = await getNotificationPermissionGranted();
    if (!granted) return;

    await configureNotificationChannels();
    await Notifications.scheduleNotificationAsync({
      identifier: FOCUS_ALARM_ID,
      content: {
        title: params.isBreak ? "Break Complete!" : "Focus Session Complete!",
        body: params.isBreak
          ? "Ready to jump back into deep focus?"
          : `Great work! Your ${params.subjectName} session is finished.`,
        sound: "focus_alarm.wav",
        data: { url: "/(tabs)/focus" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(params.secondsFromNow)),
        channelId: CHANNEL_FOCUS_ALARM,
      },
    });
  } catch {
    // Non-fatal on simulators / denied permissions
  }
}

export async function cancelFocusCompletionNotification(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(FOCUS_ALARM_ID);
  } catch {
    // Ignore if none scheduled
  }
}

export async function sendDistractionWarningNotification(strikes: number): Promise<void> {
  try {
    const granted = await getNotificationPermissionGranted();
    if (!granted) return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Strict Lockdown Active",
        body: `Return to StudyOS! Distraction strike #${strikes} recorded.`,
        data: { url: "/(tabs)/focus" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        channelId: CHANNEL_REMINDERS,
      },
    });
  } catch {
    // Non-fatal
  }
}

/**
 * Schedules local Android smart reminders matching StudyOS web's sync-reminders logic:
 * - Today's upcoming classes (15 min before start)
 * - Upcoming exams within profile.examAlertDays (next morning at 8 AM)
 * - Evening pending tasks + daily goal nudge (at 6 PM if still in the future)
 */
export async function syncLocalSmartReminders(params: {
  profile: StudentProfile;
  subjects: StudySubject[];
  timetable: TimetablePeriod[];
  tasks: StudyTask[];
  exams: StudyExam[];
  focusedTodayMinutes: number;
  timeZone: string;
}): Promise<number> {
  const granted = await getNotificationPermissionGranted();
  if (!granted) return 0;

  await configureNotificationChannels();

  // Clear previously scheduled smart reminders (preserve active focus alarm!)
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.allSettled(
    scheduled
      .filter((req) => req.identifier.startsWith("studyos-smart-"))
      .map((req) => Notifications.cancelScheduledNotificationAsync(req.identifier)),
  );

  const now = new Date();
  const parts = getZonedDateParts(now, params.timeZone);
  const todayKey = getDateKeyInTimeZone(now, params.timeZone);
  const nowMinutes = parts.hour * 60 + parts.minute;
  const subjectById = new Map(params.subjects.map((s) => [s.id, s.name]));

  const alertDays = Number.isFinite(Number(params.profile.examAlertDays))
    ? Math.max(1, Number(params.profile.examAlertDays))
    : 7;

  // Preserve 0.5h daily goal (fixes web audit bug!)
  const rawGoal = Number(params.profile.dailyGoalHours);
  const dailyGoalHours =
    Number.isFinite(rawGoal) && rawGoal >= 0.5 && rawGoal <= 16 ? rawGoal : 5.0;
  const goalMinutes = Math.round(dailyGoalHours * 60);

  let count = 0;

  // 1. Class alerts today (15 mins before start)
  const todayClasses = params.timetable.filter(
    (c) => c.dayOfWeek === parts.mondayIndex,
  );
  for (const slot of todayClasses) {
    const startMins = timeToMinutes(slot.startTime);
    const alertMins = startMins - 15;
    const diffMinutes = alertMins - nowMinutes;
    if (diffMinutes >= 1) {
      const subjectName = subjectById.get(slot.subjectId) ?? "Class";
      await Notifications.scheduleNotificationAsync({
        identifier: `studyos-smart-class-${slot.id}`,
        content: {
          title: `${subjectName} in 15 min`,
          body: slot.room ? `${slot.topic || "Scheduled period"} · ${slot.room}` : slot.topic || "Scheduled period",
          data: { url: "/(tabs)/timetable" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: diffMinutes * 60,
          channelId: CHANNEL_REMINDERS,
        },
      });
      count += 1;
    }
  }

  // 2. Evening tasks & daily goal nudge (6:00 PM local)
  const eveningMinutes = 18 * 60;
  const minsUntilEvening = eveningMinutes - nowMinutes;
  if (minsUntilEvening >= 2) {
    const duePendingTasks = params.tasks.filter((t) => {
      if (isTaskCompletedOnDate(t, todayKey)) return false;
      if (isRecurringTask(t.repeatDays)) {
        return isTaskScheduledOnDay(t.repeatDays, parts.mondayIndex);
      }
      return Boolean(t.dueDate && t.dueDate <= todayKey);
    });

    if (duePendingTasks.length > 0) {
      await Notifications.scheduleNotificationAsync({
        identifier: `studyos-smart-tasks-${todayKey}`,
        content: {
          title: `${duePendingTasks.length} pending task${duePendingTasks.length === 1 ? "" : "s"} today`,
          body: duePendingTasks
            .slice(0, 2)
            .map((t) => t.title)
            .join(" • "),
          data: { url: "/(tabs)/tasks" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: minsUntilEvening * 60,
          channelId: CHANNEL_REMINDERS,
        },
      });
      count += 1;
    }

    if (params.focusedTodayMinutes < goalMinutes) {
      const remainingMins = goalMinutes - params.focusedTodayMinutes;
      await Notifications.scheduleNotificationAsync({
        identifier: `studyos-smart-goal-${todayKey}`,
        content: {
          title: "Daily Study Goal Reminder",
          body: `${remainingMins} min left to hit your ${dailyGoalHours}h goal today.`,
          data: { url: "/(tabs)/focus" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: (minsUntilEvening + 1) * 60,
          channelId: CHANNEL_REMINDERS,
        },
      });
      count += 1;
    }
  }

  // 3. Upcoming exams within examAlertDays (schedule tomorrow morning 8:00 AM summary)
  const upcomingSoon = params.exams.filter((e) => {
    const daysLeft = getDaysDifferenceFromKeys(e.examDate, todayKey);
    return daysLeft > 0 && daysLeft <= alertDays;
  });
  if (upcomingSoon.length > 0) {
    const minsUntilTomorrow8AM = (24 * 60 - nowMinutes) + 8 * 60;
    const first = upcomingSoon[0];
    const daysLeft = getDaysDifferenceFromKeys(first.examDate, todayKey);
    await Notifications.scheduleNotificationAsync({
      identifier: `studyos-smart-exam-${todayKey}`,
      content: {
        title: `Upcoming Exam: ${first.title}`,
        body:
          daysLeft === 1
            ? `Tomorrow! Readiness: ${first.readinessPercent}%`
            : `In ${daysLeft} days · Readiness: ${first.readinessPercent}%`,
        data: { url: "/exams" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(60, minsUntilTomorrow8AM * 60),
        channelId: CHANNEL_REMINDERS,
      },
    });
    count += 1;
  }

  return count;
}

export async function cancelAllStudyNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore
  }
}
