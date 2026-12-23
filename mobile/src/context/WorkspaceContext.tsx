import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import type {
  ActionResult,
  AppNotification,
  StudyExam,
  StudySessionItem,
  StudySubject,
  StudyTask,
  TaskStatus,
  TimetablePeriod,
  WorkspaceAnalytics,
} from "@/types";
import { computeWorkspaceAnalytics } from "@/lib/analytics-logic";
import {
  fetchAllWorkspaceData,
  markAllNotificationsRead as apiMarkAllRead,
  markNotificationRead as apiMarkRead,
  toggleTaskStatus as apiToggleTask,
  updateExamReadiness as apiUpdateExamReadiness,
} from "@/lib/api";
import { getDateKeyInTimeZone, resolveSafeTimeZone } from "@/lib/date-utils";
import { syncLocalSmartReminders } from "@/lib/notifications";
import { isRecurringTask } from "@/lib/tasks-logic";
import { useAuth } from "./AuthContext";

interface FocusPrefill {
  subjectId: string | null;
  minutes: number;
  goal: string;
  token: number;
}

interface WorkspaceContextValue {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  timeZone: string;
  todayKey: string;
  subjects: StudySubject[];
  timetable: TimetablePeriod[];
  tasks: StudyTask[];
  exams: StudyExam[];
  sessions: StudySessionItem[];
  notifications: AppNotification[];
  unreadCount: number;
  analytics: WorkspaceAnalytics;
  focusPrefill: FocusPrefill | null;
  setFocusPrefill: (prefill: Omit<FocusPrefill, "token">) => void;
  clearFocusPrefill: () => void;
  refreshWorkspace: (options?: { silent?: boolean }) => Promise<void>;
  toggleTaskOptimistic: (
    task: StudyTask,
    nextStatus: TaskStatus,
  ) => Promise<ActionResult>;
  stepExamReadinessOptimistic: (
    exam: StudyExam,
    nextPercent: number,
  ) => Promise<ActionResult>;
  markNotificationReadOptimistic: (id: string) => Promise<void>;
  markAllNotificationsReadOptimistic: () => Promise<void>;
  resyncSmartReminders: () => Promise<number>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, isInstituteAccount, deviceTimeZone } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<StudySubject[]>([]);
  const [timetable, setTimetable] = useState<TimetablePeriod[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [exams, setExams] = useState<StudyExam[]>([]);
  const [sessions, setSessions] = useState<StudySessionItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [focusPrefill, setFocusPrefillState] = useState<FocusPrefill | null>(null);

  const timeZone = useMemo(
    () => resolveSafeTimeZone(profile?.timezone ?? deviceTimeZone),
    [profile?.timezone, deviceTimeZone],
  );

  const [clockTick, setClockTick] = useState(0);
  const lastDayKeyRef = useRef<string>(getDateKeyInTimeZone(new Date(), timeZone));
  const lastReminderSyncRef = useRef<number>(0);

  const refreshWorkspace = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!user || isInstituteAccount) {
        setSubjects([]);
        setTimetable([]);
        setTasks([]);
        setExams([]);
        setSessions([]);
        setNotifications([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (!options?.silent) {
        setRefreshing(true);
      }

      try {
        const data = await fetchAllWorkspaceData(user.id);
        setSubjects(data.subjects);
        setTimetable(data.timetable);
        setTasks(data.tasks);
        setExams(data.exams);
        setSessions(data.sessions);
        setNotifications(data.notifications);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to sync your study workspace.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, isInstituteAccount],
  );

  // Initial load on sign-in
  useEffect(() => {
    if (!user || isInstituteAccount) {
      setLoading(false);
      setSubjects([]);
      setTimetable([]);
      setTasks([]);
      setExams([]);
      setSessions([]);
      setNotifications([]);
      return;
    }
    setLoading(true);
    refreshWorkspace({ silent: true });
  }, [user?.id, isInstituteAccount, refreshWorkspace]);

  // Midnight rollover watcher + foreground AppState refresh
  useEffect(() => {
    const checkDayRollover = () => {
      const current = getDateKeyInTimeZone(new Date(), timeZone);
      if (current !== lastDayKeyRef.current) {
        lastDayKeyRef.current = current;
        setClockTick((t) => t + 1);
        if (user && !isInstituteAccount) {
          refreshWorkspace({ silent: true });
        }
      }
    };

    const interval = setInterval(checkDayRollover, 30_000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        checkDayRollover();
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [timeZone, user, isInstituteAccount, refreshWorkspace]);

  const analytics = useMemo(() => {
    // clockTick forces recompute when local midnight rolls over
    void clockTick;
    return computeWorkspaceAnalytics({
      profile,
      subjects,
      timetable,
      tasks,
      exams,
      sessions,
      timeZone,
    });
  }, [profile, subjects, timetable, tasks, exams, sessions, timeZone, clockTick]);

  // Merge computed weekly hours onto subjects for consistent UI everywhere
  const subjectsWithHours = useMemo(() => {
    const map = new Map(
      analytics.subjectBreakdown.map((s) => [s.id, s.completedHoursThisWeek]),
    );
    return subjects.map((s) => ({
      ...s,
      completedHoursThisWeek: map.get(s.id) ?? 0,
    }));
  }, [subjects, analytics.subjectBreakdown]);

  const resyncSmartReminders = useCallback(async () => {
    if (!profile || isInstituteAccount) return 0;
    const count = await syncLocalSmartReminders({
      profile,
      subjects: subjectsWithHours,
      timetable,
      tasks,
      exams,
      focusedTodayMinutes: analytics.focusedTodayMinutes,
      timeZone,
    });
    lastReminderSyncRef.current = Date.now();
    return count;
  }, [
    profile,
    isInstituteAccount,
    subjectsWithHours,
    timetable,
    tasks,
    exams,
    analytics.focusedTodayMinutes,
    timeZone,
  ]);

  // Debounced background reminder sync when data settles (max once per 3 mins)
  useEffect(() => {
    if (!profile || loading || isInstituteAccount) return;
    if (Date.now() - lastReminderSyncRef.current < 180_000) return;
    const timer = setTimeout(() => {
      resyncSmartReminders().catch(() => undefined);
    }, 2500);
    return () => clearTimeout(timer);
  }, [profile, loading, isInstituteAccount, resyncSmartReminders]);

  const toggleTaskOptimistic = useCallback(
    async (task: StudyTask, nextStatus: TaskStatus): Promise<ActionResult> => {
      if (!user) return { success: false, error: "Not signed in." };
      const snapshot = tasks;
      const recurring = isRecurringTask(task.repeatDays);

      setTasks((prev) =>
        prev.map((item) => {
          if (item.id !== task.id) return item;
          if (recurring) {
            return {
              ...item,
              status: "pending",
              lastCompletedDate:
                nextStatus === "completed" ? analytics.todayKey : null,
            };
          }
          return { ...item, status: nextStatus, lastCompletedDate: null };
        }),
      );

      const res = await apiToggleTask(
        user.id,
        task.id,
        nextStatus,
        analytics.todayKey,
      );
      if (!res.success) {
        setTasks(snapshot);
      } else {
        refreshWorkspace({ silent: true }).catch(() => undefined);
      }
      return res;
    },
    [user, tasks, analytics.todayKey, refreshWorkspace],
  );

  const stepExamReadinessOptimistic = useCallback(
    async (exam: StudyExam, nextPercent: number): Promise<ActionResult> => {
      if (!user) return { success: false, error: "Not signed in." };
      const clamped = Math.max(0, Math.min(100, Math.round(nextPercent)));
      const snapshot = exams;

      setExams((prev) =>
        prev.map((e) =>
          e.id === exam.id ? { ...e, readinessPercent: clamped } : e,
        ),
      );

      const res = await apiUpdateExamReadiness(user.id, exam.id, clamped);
      if (!res.success) {
        setExams(snapshot);
      }
      return res;
    },
    [user, exams],
  );

  const markNotificationReadOptimistic = useCallback(
    async (id: string) => {
      if (!user) return;
      const snapshot = notifications;
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
      const res = await apiMarkRead(user.id, id);
      if (!res.success) {
        // Proper rollback (fixes web audit stuck-read bug!)
        setNotifications(snapshot);
      }
    },
    [user, notifications],
  );

  const markAllNotificationsReadOptimistic = useCallback(async () => {
    if (!user) return;
    const snapshot = notifications;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    const res = await apiMarkAllRead(user.id);
    if (!res.success) {
      setNotifications(snapshot);
    }
  }, [user, notifications]);

  const setFocusPrefill = useCallback((prefill: Omit<FocusPrefill, "token">) => {
    setFocusPrefillState({ ...prefill, token: Date.now() });
  }, []);

  const clearFocusPrefill = useCallback(() => {
    setFocusPrefillState(null);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      loading,
      refreshing,
      error,
      timeZone,
      todayKey: analytics.todayKey,
      subjects: subjectsWithHours,
      timetable,
      tasks,
      exams,
      sessions,
      notifications,
      unreadCount,
      analytics,
      focusPrefill,
      setFocusPrefill,
      clearFocusPrefill,
      refreshWorkspace,
      toggleTaskOptimistic,
      stepExamReadinessOptimistic,
      markNotificationReadOptimistic,
      markAllNotificationsReadOptimistic,
      resyncSmartReminders,
    }),
    [
      loading,
      refreshing,
      error,
      timeZone,
      analytics,
      subjectsWithHours,
      timetable,
      tasks,
      exams,
      sessions,
      notifications,
      unreadCount,
      focusPrefill,
      setFocusPrefill,
      clearFocusPrefill,
      refreshWorkspace,
      toggleTaskOptimistic,
      stepExamReadinessOptimistic,
      markNotificationReadOptimistic,
      markAllNotificationsReadOptimistic,
      resyncSmartReminders,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
