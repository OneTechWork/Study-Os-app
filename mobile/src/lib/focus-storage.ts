import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ActiveFocusSnapshot } from "@/types";

const ACTIVE_TIMER_KEY = "studyos_active_focus_snapshot_v1";
const DRAFT_GOAL_KEY = "studyos_focus_goal_draft_v1";
const DRAFT_SUBJECT_KEY = "studyos_focus_subject_draft_v1";

export async function saveActiveFocusSnapshot(
  snapshot: ActiveFocusSnapshot,
): Promise<void> {
  await AsyncStorage.setItem(ACTIVE_TIMER_KEY, JSON.stringify(snapshot));
}

export async function loadActiveFocusSnapshot(): Promise<ActiveFocusSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_TIMER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveFocusSnapshot>;
    if (
      typeof parsed.plannedSeconds !== "number" ||
      typeof parsed.sessionStartIso !== "string"
    ) {
      return null;
    }
    return {
      isRunning: Boolean(parsed.isRunning),
      isPaused: Boolean(parsed.isPaused),
      isBreak: Boolean(parsed.isBreak),
      strictMode: Boolean(parsed.strictMode),
      presetId: parsed.presetId ?? "pomodoro",
      plannedSeconds: parsed.plannedSeconds,
      remainingSeconds: Math.max(0, Number(parsed.remainingSeconds ?? 0)),
      endTimestampMs:
        typeof parsed.endTimestampMs === "number" ? parsed.endTimestampMs : null,
      sessionStartIso: parsed.sessionStartIso,
      subjectId: typeof parsed.subjectId === "string" ? parsed.subjectId : null,
      goalNote: typeof parsed.goalNote === "string" ? parsed.goalNote : "",
      strikes: Math.max(0, Number(parsed.strikes ?? 0)),
      savedAtMs: typeof parsed.savedAtMs === "number" ? parsed.savedAtMs : Date.now(),
    };
  } catch {
    return null;
  }
}

export async function clearActiveFocusSnapshot(): Promise<void> {
  await AsyncStorage.removeItem(ACTIVE_TIMER_KEY);
}

export async function saveFocusDraft(goal: string, subjectId: string | null): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(DRAFT_GOAL_KEY, goal),
    subjectId
      ? AsyncStorage.setItem(DRAFT_SUBJECT_KEY, subjectId)
      : AsyncStorage.removeItem(DRAFT_SUBJECT_KEY),
  ]);
}

export async function loadFocusDraft(): Promise<{
  goal: string;
  subjectId: string | null;
}> {
  const [goal, subjectId] = await Promise.all([
    AsyncStorage.getItem(DRAFT_GOAL_KEY),
    AsyncStorage.getItem(DRAFT_SUBJECT_KEY),
  ]);
  return {
    goal: goal ?? "",
    subjectId: subjectId ?? null,
  };
}

export async function clearAllFocusStorage(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(ACTIVE_TIMER_KEY),
    AsyncStorage.removeItem(DRAFT_GOAL_KEY),
    AsyncStorage.removeItem(DRAFT_SUBJECT_KEY),
  ]);
}
