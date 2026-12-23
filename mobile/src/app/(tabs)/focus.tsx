import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  Vibration,
  View,
} from "react-native";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Volume2,
} from "lucide-react-native";
import {
  Badge,
  BottomSheet,
  Button,
  Chip,
  ConfirmDialog,
  GlassCard,
  Input,
  Screen,
  SectionHeader,
} from "@/components/ui";
import { ProgressRing } from "@/components/charts/StudyCharts";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { deleteStudySession, logStudySession } from "@/lib/api";
import { FOCUS_PRESETS } from "@/lib/constants";
import {
  formatClockMMSS,
  formatDurationCompact,
  formatShortDate,
  getDateKeyInTimeZone,
} from "@/lib/date-utils";
import {
  clearActiveFocusSnapshot,
  loadActiveFocusSnapshot,
  loadFocusDraft,
  saveActiveFocusSnapshot,
  saveFocusDraft,
} from "@/lib/focus-storage";
import {
  cancelFocusCompletionNotification,
  scheduleFocusCompletionNotification,
  sendDistractionWarningNotification,
} from "@/lib/notifications";
import { colors, radius, shadows, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

const HOLD_EXIT_MS = 3000;
const KEEP_AWAKE_TAG = "studyos-focus-timer";

export default function FocusScreen() {
  const { user, profile } = useAuth();
  const {
    subjects,
    sessions,
    analytics,
    timeZone,
    refreshing,
    refreshWorkspace,
    focusPrefill,
    clearFocusPrefill,
  } = useWorkspace();
  const { showToast } = useToast();

  const player = useAudioPlayer(require("../../../assets/sounds/focus_alarm.wav"));

  // Config state
  const defaultFocusMins = profile?.defaultFocusMinutes ?? 25;
  const defaultBreakMins = profile?.defaultBreakMinutes ?? 5;
  const [presetId, setPresetId] = useState<
    "pomodoro" | "deep" | "sprint" | "break" | "custom"
  >("pomodoro");
  const [isBreak, setIsBreak] = useState(false);
  const [plannedSeconds, setPlannedSeconds] = useState(defaultFocusMins * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(defaultFocusMins * 60);
  const [customMinutes, setCustomMinutes] = useState(String(defaultFocusMins));
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [goalNote, setGoalNote] = useState("");
  const [strictMode, setStrictMode] = useState(
    profile?.strictLockdownDefault ?? true,
  );
  const [alarmEnabled, setAlarmEnabled] = useState(
    profile?.alarmSoundEnabled ?? true,
  );

  // Runtime state
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [lockdownOpen, setLockdownOpen] = useState(false);
  const [alarmRinging, setAlarmRinging] = useState(false);
  const [strikes, setStrikes] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0);

  // Modals
  const [manualOpen, setManualOpen] = useState(false);
  const [manualMinutes, setManualMinutes] = useState("45");
  const [manualSubjectId, setManualSubjectId] = useState<string | null>(null);
  const [loggingManual, setLoggingManual] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [switchWarning, setSwitchWarning] = useState<{
    pendingAction: () => void;
    elapsedMins: number;
    wasBreak: boolean;
  } | null>(null);

  // Refs to avoid stale closures in intervals & AppState listeners
  const endTimestampRef = useRef<number | null>(null);
  const sessionStartIsoRef = useRef<string>(new Date().toISOString());
  const completionFiredRef = useRef(false);
  const alarmIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdStartRef = useRef<number>(0);
  const hydratedRef = useRef(false);
  const abortQuitRef = useRef<() => void>(() => undefined);

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );
  const activeSubjectName = selectedSubjectId
    ? subjectById.get(selectedSubjectId)?.name ?? "General Study"
    : "General Study";

  const playAlarmOnce = useCallback(() => {
    try {
      Vibration.vibrate([0, 400, 180, 400, 180, 600]);
      if (alarmEnabled) {
        player.seekTo(0);
        player.play();
      }
    } catch {
      // Safe fallback
    }
  }, [alarmEnabled, player]);

  const stopAlarm = useCallback(() => {
    if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
    Vibration.cancel();
    try {
      player.pause();
    } catch {
      // Ignore
    }
    setAlarmRinging(false);
  }, [player]);

  const triggerSessionComplete = useCallback(async () => {
    if (completionFiredRef.current) return;
    completionFiredRef.current = true;
    setIsRunning(false);
    setIsPaused(false);
    setLockdownOpen(false);
    setRemainingSeconds(0);
    endTimestampRef.current = null;

    await clearActiveFocusSnapshot().catch(() => undefined);
    await cancelFocusCompletionNotification().catch(() => undefined);
    deactivateKeepAwake(KEEP_AWAKE_TAG);

    setAlarmRinging(true);
    playAlarmOnce();
    alarmIntervalRef.current = setInterval(playAlarmOnce, 2200);

    if (!isBreak && user) {
      const mins = Math.max(1, Math.round(plannedSeconds / 60));
      const res = await logStudySession(user.id, {
        subjectId: selectedSubjectId,
        durationMinutes: mins,
        startedAtIso: sessionStartIsoRef.current,
        source: "timer",
        timeZone,
      });
      if (res.success) {
        await refreshWorkspace({ silent: true });
        showToast(`Logged ${mins}m of ${activeSubjectName}!`, "success");
      } else {
        showToast(res.error ?? "Failed to log session.", "error");
      }
    } else if (isBreak) {
      showToast("Break finished! Ready for your next block.", "info");
    }
  }, [
    isBreak,
    user,
    plannedSeconds,
    selectedSubjectId,
    timeZone,
    refreshWorkspace,
    showToast,
    activeSubjectName,
    playAlarmOnce,
  ]);

  // Hydrate draft + crash/background recovery snapshot on mount
  useEffect(() => {
    let active = true;
    async function hydrate() {
      const [draft, snap] = await Promise.all([
        loadFocusDraft(),
        loadActiveFocusSnapshot(),
      ]);
      if (!active) return;
      if (draft.goal) setGoalNote(draft.goal);
      if (draft.subjectId) setSelectedSubjectId(draft.subjectId);

      if (snap) {
        setPresetId(snap.presetId);
        setIsBreak(snap.isBreak);
        setStrictMode(snap.strictMode);
        setPlannedSeconds(snap.plannedSeconds);
        setSelectedSubjectId(snap.subjectId);
        setGoalNote(snap.goalNote);
        setStrikes(snap.strikes);
        sessionStartIsoRef.current = snap.sessionStartIso;

        if (snap.isRunning && snap.endTimestampMs) {
          const left = Math.ceil((snap.endTimestampMs - Date.now()) / 1000);
          if (left <= 0) {
            setRemainingSeconds(0);
            completionFiredRef.current = false;
            setTimeout(() => {
              triggerSessionComplete().catch(() => undefined);
            }, 300);
          } else {
            endTimestampRef.current = snap.endTimestampMs;
            setRemainingSeconds(left);
            setIsRunning(true);
            setIsPaused(false);
            if (snap.strictMode && !snap.isBreak) {
              setLockdownOpen(true);
            }
            activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
          }
        } else if (snap.isPaused && snap.remainingSeconds > 0) {
          setRemainingSeconds(snap.remainingSeconds);
          setIsPaused(true);
          setIsRunning(false);
        }
      }
      hydratedRef.current = true;
    }
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  // Apply Smart Plan prefill context (fixes web audit bug where Focus dropped context!)
  useEffect(() => {
    if (!focusPrefill) return;
    if (!isRunning && !isPaused) {
      setSelectedSubjectId(focusPrefill.subjectId);
      setGoalNote(focusPrefill.goal);
      const mins = Math.max(1, Math.min(180, Math.round(focusPrefill.minutes)));
      setPresetId("custom");
      setIsBreak(false);
      setCustomMinutes(String(mins));
      setPlannedSeconds(mins * 60);
      setRemainingSeconds(mins * 60);
      clearFocusPrefill();
      showToast(`Loaded "${focusPrefill.goal}" (${mins}m)`, "info");
    }
  }, [focusPrefill, isRunning, isPaused, clearFocusPrefill, showToast]);

  // Persist draft note/subject
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveFocusDraft(goalNote, selectedSubjectId).catch(() => undefined);
  }, [goalNote, selectedSubjectId]);

  // Drift-free 250ms tick loop
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      if (!endTimestampRef.current) return;
      const left = Math.max(
        0,
        Math.ceil((endTimestampRef.current - Date.now()) / 1000),
      );
      setRemainingSeconds(left);
      if (left === 0) {
        triggerSessionComplete().catch(() => undefined);
      }
    }, 250);
    return () => clearInterval(id);
  }, [isRunning, triggerSessionComplete]);

  // AppState distraction strike tracking during Strict Lockdown
  useEffect(() => {
    if (!isRunning || !strictMode || isBreak) return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background") {
        setStrikes((prev) => {
          const next = prev + 1;
          sendDistractionWarningNotification(next).catch(() => undefined);
          saveActiveFocusSnapshot({
            isRunning: true,
            isPaused: false,
            isBreak,
            strictMode,
            presetId,
            plannedSeconds,
            remainingSeconds,
            endTimestampMs: endTimestampRef.current,
            sessionStartIso: sessionStartIsoRef.current,
            subjectId: selectedSubjectId,
            goalNote,
            strikes: next,
            savedAtMs: Date.now(),
          }).catch(() => undefined);
          return next;
        });
      }
    });
    return () => sub.remove();
  }, [
    isRunning,
    strictMode,
    isBreak,
    presetId,
    plannedSeconds,
    remainingSeconds,
    selectedSubjectId,
    goalNote,
  ]);

  // Android hardware back button protection during strict lockdown
  useEffect(() => {
    if (!lockdownOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => undefined,
      );
      showToast("Hold 'Quit Session' for 3 seconds to exit lockdown.", "info");
      return true;
    });
    return () => sub.remove();
  }, [lockdownOpen, showToast]);

  // Clean timers on unmount
  useEffect(() => {
    return () => {
      if (alarmIntervalRef.current) clearInterval(alarmIntervalRef.current);
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
      Vibration.cancel();
      deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, []);

  const persistSnapshot = (running: boolean, paused: boolean, rem: number) => {
    saveActiveFocusSnapshot({
      isRunning: running,
      isPaused: paused,
      isBreak,
      strictMode,
      presetId,
      plannedSeconds,
      remainingSeconds: rem,
      endTimestampMs: endTimestampRef.current,
      sessionStartIso: sessionStartIsoRef.current,
      subjectId: selectedSubjectId,
      goalNote,
      strikes,
      savedAtMs: Date.now(),
    }).catch(() => undefined);
  };

  const handleStart = async () => {
    completionFiredRef.current = false;
    const baseSec = remainingSeconds > 0 ? remainingSeconds : plannedSeconds;
    const endMs = Date.now() + baseSec * 1000;
    endTimestampRef.current = endMs;
    if (!isPaused) {
      sessionStartIsoRef.current = new Date().toISOString();
      setStrikes(0);
    }
    setIsRunning(true);
    setIsPaused(false);
    setRemainingSeconds(baseSec);

    if (strictMode && !isBreak) {
      setLockdownOpen(true);
    }
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);

    persistSnapshot(true, false, baseSec);
    scheduleFocusCompletionNotification({
      secondsFromNow: baseSec,
      isBreak,
      subjectName: activeSubjectName,
    }).catch(() => undefined);
  };

  const handlePause = async () => {
    const left = endTimestampRef.current
      ? Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000))
      : remainingSeconds;
    endTimestampRef.current = null;
    setRemainingSeconds(left);
    setIsRunning(false);
    setIsPaused(true);
    setLockdownOpen(false);
    deactivateKeepAwake(KEEP_AWAKE_TAG);
    await cancelFocusCompletionNotification().catch(() => undefined);
    persistSnapshot(false, true, left);
  };

  const finishAndReset = useCallback(
    async (logPartial: boolean) => {
      const elapsedSecs = plannedSeconds - remainingSeconds;
      const elapsedMins = Math.floor(elapsedSecs / 60);

      endTimestampRef.current = null;
      setIsRunning(false);
      setIsPaused(false);
      setLockdownOpen(false);
      setHoldProgress(0);
      setStrikes(0);
      setRemainingSeconds(plannedSeconds);

      deactivateKeepAwake(KEEP_AWAKE_TAG);
      await clearActiveFocusSnapshot().catch(() => undefined);
      await cancelFocusCompletionNotification().catch(() => undefined);

      if (logPartial && !isBreak && elapsedMins >= 1 && user) {
        const res = await logStudySession(user.id, {
          subjectId: selectedSubjectId,
          durationMinutes: elapsedMins,
          startedAtIso: sessionStartIsoRef.current,
          source: "timer",
          timeZone,
        });
        if (res.success) {
          await refreshWorkspace({ silent: true });
          showToast(`Saved ${elapsedMins}m partial progress!`, "success");
        }
      }
    },
    [
      plannedSeconds,
      remainingSeconds,
      isBreak,
      user,
      selectedSubjectId,
      timeZone,
      refreshWorkspace,
      showToast,
    ],
  );

  abortQuitRef.current = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => undefined,
    );
    finishAndReset(true).catch(() => undefined);
  };

  const beginHoldExit = () => {
    holdStartRef.current = Date.now();
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(1, elapsed / HOLD_EXIT_MS);
      setHoldProgress(pct);
      if (pct >= 1) {
        if (holdTimerRef.current) {
          clearInterval(holdTimerRef.current);
          holdTimerRef.current = null;
        }
        abortQuitRef.current();
      }
    }, 40);
  };

  const cancelHoldExit = () => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  };

  const guardedSwitch = (action: () => void) => {
    const elapsedMins = Math.floor((plannedSeconds - remainingSeconds) / 60);
    if ((isRunning || isPaused) && elapsedMins >= 1) {
      setSwitchWarning({
        pendingAction: action,
        elapsedMins,
        wasBreak: isBreak,
      });
      return;
    }
    action();
  };

  const selectPreset = (id: "pomodoro" | "deep" | "sprint" | "break") => {
    const preset = FOCUS_PRESETS.find((p) => p.id === id)!;
    const mins =
      id === "break"
        ? defaultBreakMins
        : id === "pomodoro"
          ? defaultFocusMins
          : preset.minutes;
    guardedSwitch(() => {
      finishAndReset(false).catch(() => undefined);
      setPresetId(id);
      setIsBreak(preset.isBreak);
      setPlannedSeconds(mins * 60);
      setRemainingSeconds(mins * 60);
      setCustomMinutes(String(mins));
    });
  };

  const applyCustomMinutes = () => {
    const mins = Math.max(1, Math.min(180, Math.round(Number(customMinutes) || 25)));
    guardedSwitch(() => {
      finishAndReset(false).catch(() => undefined);
      setPresetId("custom");
      setIsBreak(false);
      setPlannedSeconds(mins * 60);
      setRemainingSeconds(mins * 60);
      setCustomMinutes(String(mins));
    });
  };

  const handleManualLog = async () => {
    if (!user) return;
    const mins = Math.round(Number(manualMinutes));
    if (!Number.isFinite(mins) || mins < 1 || mins > 600) {
      showToast("Enter 1–600 minutes.", "error");
      return;
    }
    setLoggingManual(true);
    try {
      const res = await logStudySession(user.id, {
        subjectId: manualSubjectId,
        durationMinutes: mins,
        source: "manual",
        timeZone,
      });
      if (!res.success) {
        showToast(res.error ?? "Unable to log session.", "error");
        return;
      }
      setManualOpen(false);
      await refreshWorkspace({ silent: true });
      showToast(`Logged ${mins}m study session!`, "success");
    } finally {
      setLoggingManual(false);
    }
  };

  const handleDeleteSession = async () => {
    if (!user || !deleteTargetId) return;
    setDeleting(true);
    try {
      const res = await deleteStudySession(user.id, deleteTargetId);
      if (!res.success) {
        showToast(res.error ?? "Unable to delete session.", "error");
        return;
      }
      setDeleteTargetId(null);
      await refreshWorkspace({ silent: true });
      showToast("Session deleted.", "info");
    } finally {
      setDeleting(false);
    }
  };

  const progress =
    plannedSeconds > 0 ? 1 - remainingSeconds / plannedSeconds : 0;

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      bottomInsetSpace={112}
      contentContainerStyle={styles.content}
    >
      <View style={styles.headerRow}>
        <View style={styles.flex1}>
          <Text style={styles.title}>Focus Mode</Text>
          <Text style={styles.subtitle}>
            {formatDurationCompact(analytics.focusedTodayMinutes)} today ·{" "}
            {formatDurationCompact(analytics.focusedWeekMinutes)} this week
          </Text>
        </View>
        <Button
          title="Log"
          size="sm"
          variant="secondary"
          icon={<Plus size={15} color={colors.cyan} />}
          onPress={() => {
            setManualSubjectId(selectedSubjectId);
            setManualOpen(true);
          }}
        />
      </View>

      {/* Main Timer Card */}
      <GlassCard variant="highlight" style={styles.timerCard}>
        <View style={styles.modeBadgeRow}>
          <Badge
            label={isBreak ? "RECOVERY BREAK" : activeSubjectName.toUpperCase()}
            variant={isBreak ? "emerald" : "cyan"}
          />
          {strictMode && !isBreak ? (
            <Badge
              label="Strict Lockdown"
              variant="violet"
              icon={<ShieldCheck size={11} color={colors.violetBright} />}
            />
          ) : null}
        </View>

        <ProgressRing
          progress={progress}
          size={212}
          strokeWidth={12}
          startColor={isBreak ? colors.emerald : colors.violetBright}
          endColor={isBreak ? colors.cyan : colors.cyan}
          centerTitle={formatClockMMSS(remainingSeconds)}
          centerSubtitle={
            isRunning
              ? isBreak
                ? "Resting..."
                : "In deep focus"
              : isPaused
                ? "Paused"
                : `${Math.round(plannedSeconds / 60)} min session`
          }
        />

        {goalNote.trim() ? (
          <Text style={styles.goalPreview} numberOfLines={2}>
            “{goalNote.trim()}”
          </Text>
        ) : null}

        <View style={styles.primaryControls}>
          {isRunning ? (
            <Button
              title="Pause"
              variant="secondary"
              size="lg"
              icon={<Pause size={18} color={colors.textPrimary} />}
              onPress={handlePause}
              style={styles.flex2}
            />
          ) : (
            <Button
              title={isPaused ? "Resume Focus" : isBreak ? "Start Break" : "Start Focus"}
              size="lg"
              variant={isBreak ? "emerald" : "primary"}
              icon={<Play size={18} color="#fff" />}
              onPress={handleStart}
              style={styles.flex2}
            />
          )}
          <Button
            title="Reset"
            variant="secondary"
            size="lg"
            icon={<RotateCcw size={17} color={colors.textSecondary} />}
            onPress={() => guardedSwitch(() => finishAndReset(false))}
            style={styles.flex1}
          />
        </View>
      </GlassCard>

      {/* Presets */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        {FOCUS_PRESETS.map((p) => {
          const displayMins =
            p.id === "break"
              ? defaultBreakMins
              : p.id === "pomodoro"
                ? defaultFocusMins
                : p.minutes;
          return (
            <Chip
              key={p.id}
              label={`${p.label} (${displayMins}m)`}
              selected={presetId === p.id}
              onPress={() => selectPreset(p.id)}
            />
          );
        })}
      </ScrollView>

      {/* Session Configuration */}
      <GlassCard style={styles.configCard}>
        <Text style={styles.configHeading}>Session Setup</Text>

        <View style={styles.customRow}>
          <Input
            label="Custom Minutes (1–180)"
            value={customMinutes}
            onChangeText={setCustomMinutes}
            keyboardType="number-pad"
            containerStyle={styles.flex1}
          />
          <Button
            title="Set"
            variant="outline"
            onPress={applyCustomMinutes}
            style={{ marginTop: 20 }}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Subject</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            <Chip
              label="General Study"
              selected={selectedSubjectId === null}
              onPress={() => setSelectedSubjectId(null)}
            />
            {subjects.map((sub) => (
              <Chip
                key={sub.id}
                label={sub.name}
                dotColor={SUBJECT_PALETTES[sub.color].hex}
                selected={selectedSubjectId === sub.id}
                onPress={() => setSelectedSubjectId(sub.id)}
              />
            ))}
          </ScrollView>
        </View>

        <Input
          label="Session Goal (Optional)"
          placeholder="Finish 15 integration questions..."
          value={goalNote}
          onChangeText={setGoalNote}
        />

        <View style={styles.switchRow}>
          <View style={styles.flex1}>
            <View style={styles.iconLine}>
              <ShieldCheck size={15} color={colors.violetBright} />
              <Text style={styles.switchTitle}>Strict Lockdown</Text>
            </View>
            <Text style={styles.switchSub}>
              Fullscreen mode, back-button block & strike counter.
            </Text>
          </View>
          <Switch
            value={strictMode}
            onValueChange={setStrictMode}
            trackColor={{ false: "#1E293B", true: colors.violet }}
            thumbColor="#fff"
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.flex1}>
            <View style={styles.iconLine}>
              <Volume2 size={15} color={colors.cyan} />
              <Text style={styles.switchTitle}>Completion Alarm Sound</Text>
            </View>
            <Text style={styles.switchSub}>
              Plays chime + vibration when the timer reaches 00:00.
            </Text>
          </View>
          <Switch
            value={alarmEnabled}
            onValueChange={setAlarmEnabled}
            trackColor={{ false: "#1E293B", true: colors.cyanDark }}
            thumbColor="#fff"
          />
        </View>
      </GlassCard>

      {/* Recent Study Sessions */}
      <View style={styles.recentSection}>
        <SectionHeader
          title={`Recent Sessions (${analytics.totalSessionsCount})`}
        />
        {sessions.length === 0 ? (
          <GlassCard variant="sub">
            <Text style={styles.emptyText}>
              Complete a focus session or tap Log to record offline study time.
            </Text>
          </GlassCard>
        ) : (
          <View style={styles.recentList}>
            {sessions.slice(0, 12).map((sess) => {
              const sub = sess.subjectId ? subjectById.get(sess.subjectId) : null;
              const pal = SUBJECT_PALETTES[sub?.color ?? "violet"];
              const dKey = getDateKeyInTimeZone(new Date(sess.startedAt), timeZone);
              return (
                <GlassCard key={sess.id} variant="sub" style={styles.sessRow}>
                  <View style={[styles.sessDot, { backgroundColor: pal.hex }]} />
                  <View style={styles.flex1}>
                    <Text style={styles.sessTitle} numberOfLines={1}>
                      {sub?.name ?? "General Study"}
                    </Text>
                    <Text style={styles.sessMeta}>
                      {formatShortDate(dKey)}
                    </Text>
                  </View>
                  <Badge
                    label={formatDurationCompact(sess.durationMinutes)}
                    variant="cyan"
                  />
                  <Pressable
                    onPress={() => setDeleteTargetId(sess.id)}
                    hitSlop={10}
                    accessibilityLabel={`Delete ${sess.durationMinutes} minute ${sub?.name ?? "General Study"} session`}
                  >
                    <Trash2 size={15} color={colors.roseBright} />
                  </Pressable>
                </GlassCard>
              );
            })}
          </View>
        )}
      </View>

      {/* Fullscreen Strict Lockdown Overlay */}
      <Modal
        visible={lockdownOpen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          showToast("Hold 'Quit Session' for 3s to exit lockdown.", "info");
        }}
      >
        <View style={styles.lockOverlay}>
          <Badge
            label="STRICT LOCKDOWN ACTIVE"
            variant="violet"
            icon={<ShieldAlert size={13} color={colors.violetBright} />}
          />
          <Text style={styles.lockSubject}>{activeSubjectName}</Text>
          {goalNote.trim() ? (
            <Text style={styles.lockGoal}>{goalNote.trim()}</Text>
          ) : null}

          <View style={styles.lockRingWrap}>
            <ProgressRing
              progress={progress}
              size={250}
              strokeWidth={14}
              startColor={colors.violetBright}
              endColor={colors.cyan}
              centerTitle={formatClockMMSS(remainingSeconds)}
              centerSubtitle="Stay locked in"
            />
          </View>

          <View style={styles.strikePill}>
            <AlertTriangle
              size={14}
              color={strikes > 0 ? colors.roseBright : colors.emeraldBright}
            />
            <Text
              style={[
                styles.strikeText,
                { color: strikes > 0 ? colors.roseBright : colors.emeraldBright },
              ]}
            >
              {strikes === 0
                ? "Zero distractions"
                : `${strikes} distraction strike${strikes === 1 ? "" : "s"}`}
            </Text>
          </View>

          {/* 3-Second Hold to Quit */}
          <Pressable
            onPressIn={beginHoldExit}
            onPressOut={cancelHoldExit}
            accessibilityRole="button"
            accessibilityLabel="Hold for 3 seconds to quit focus session"
            style={styles.holdBtn}
          >
            <View
              style={[
                styles.holdFill,
                { width: `${Math.round(holdProgress * 100)}%` },
              ]}
            />
            <Text style={styles.holdText}>
              {holdProgress > 0
                ? `Keep holding... ${Math.ceil(((1 - holdProgress) * HOLD_EXIT_MS) / 1000)}s`
                : "Hold 3s to Quit Session"}
            </Text>
          </Pressable>
          <Text style={styles.lockHint}>
            Switching apps records a strike. Partial minutes (≥1m) save automatically.
          </Text>
        </View>
      </Modal>

      {/* Alarm Ringing Overlay */}
      <Modal
        visible={alarmRinging}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={stopAlarm}
      >
        <View style={styles.alarmRoot}>
          <GlassCard variant="highlight" style={styles.alarmCard}>
            <View style={styles.alarmOrb}>
              <BellRing size={32} color={colors.cyan} />
            </View>
            <Text style={styles.alarmTitle}>
              {isBreak ? "Break Complete!" : "Focus Session Complete!"}
            </Text>
            <Text style={styles.alarmSub}>
              {isBreak
                ? "Time to dive back into your next study block."
                : `${Math.round(plannedSeconds / 60)} min of ${activeSubjectName} logged to your streak.`}
            </Text>
            <Button
              title="Stop Alarm"
              size="lg"
              variant="emerald"
              icon={<CheckCircle2 size={18} color="#fff" />}
              onPress={stopAlarm}
              fullWidth
            />
          </GlassCard>
        </View>
      </Modal>

      {/* Manual Study Log Sheet */}
      <BottomSheet
        visible={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Log Offline Study"
        subtitle="Counts toward streaks, weekly goals, and heatmaps"
        footer={
          <Button
            title="Save Study Log"
            onPress={handleManualLog}
            loading={loggingManual}
            size="lg"
            fullWidth
          />
        }
      >
        <Input
          label="Duration (Minutes, 1–600)"
          value={manualMinutes}
          onChangeText={setManualMinutes}
          keyboardType="number-pad"
          leftIcon={<Clock size={16} color={colors.cyan} />}
        />
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Subject</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            <Chip
              label="General Study"
              selected={manualSubjectId === null}
              onPress={() => setManualSubjectId(null)}
            />
            {subjects.map((sub) => (
              <Chip
                key={sub.id}
                label={sub.name}
                dotColor={SUBJECT_PALETTES[sub.color].hex}
                selected={manualSubjectId === sub.id}
                onPress={() => setManualSubjectId(sub.id)}
              />
            ))}
          </ScrollView>
        </View>
      </BottomSheet>

      {/* Switch Warning Dialog (Accurate Break Copy!) */}
      <ConfirmDialog
        visible={Boolean(switchWarning)}
        title={
          switchWarning?.wasBreak
            ? "Leave Current Break?"
            : "Paused Focus Progress"
        }
        description={
          switchWarning?.wasBreak
            ? `You are ${switchWarning.elapsedMins} min into your break. Switch anyway?`
            : `You already focused for ${switchWarning?.elapsedMins ?? 0} min in this session. Save partial progress or discard?`
        }
        confirmLabel={switchWarning?.wasBreak ? "Switch" : "Save & Switch"}
        destructive={false}
        onConfirm={() => {
          const action = switchWarning?.pendingAction;
          const wasBreak = switchWarning?.wasBreak ?? false;
          setSwitchWarning(null);
          finishAndReset(!wasBreak).then(() => action?.());
        }}
        onCancel={() => setSwitchWarning(null)}
      />

      <ConfirmDialog
        visible={Boolean(deleteTargetId)}
        title="Delete study session?"
        description="This removes the logged minutes from your streaks and analytics."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDeleteSession}
        onCancel={() => setDeleteTargetId(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingTop: spacing.md },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  title: { fontSize: 26, fontWeight: "800", color: colors.textPrimary, letterSpacing: -0.5 },
  subtitle: { fontSize: 12, color: colors.textMuted },
  timerCard: { alignItems: "center", gap: spacing.md, paddingVertical: spacing.xl },
  modeBadgeRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  goalPreview: { fontSize: 13, color: colors.textSecondary, fontStyle: "italic", textAlign: "center", paddingHorizontal: 16 },
  primaryControls: { flexDirection: "row", gap: 10, width: "100%", marginTop: 4 },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  configCard: { gap: spacing.md },
  configHeading: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  customRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  iconLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  switchTitle: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  switchSub: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  recentSection: { gap: 8 },
  recentList: { gap: 8 },
  sessRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  sessDot: { width: 9, height: 9, borderRadius: 5 },
  sessTitle: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  sessMeta: { fontSize: 11, color: colors.textMuted },
  emptyText: { fontSize: 12, color: colors.textMuted, textAlign: "center" },
  lockOverlay: {
    flex: 1,
    backgroundColor: "#030611",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    gap: 18,
  },
  lockSubject: { fontSize: 24, fontWeight: "800", color: colors.textPrimary, textAlign: "center" },
  lockGoal: { fontSize: 14, color: colors.textSecondary, textAlign: "center", maxWidth: 280 },
  lockRingWrap: { marginVertical: 12 },
  strikePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  strikeText: { fontSize: 12, fontWeight: "700" },
  holdBtn: {
    width: "100%",
    maxWidth: 280,
    height: 54,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.45)",
    backgroundColor: "rgba(244, 63, 94, 0.12)",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  holdFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(244, 63, 94, 0.55)",
  },
  holdText: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  lockHint: { fontSize: 11, color: colors.textSubtle, textAlign: "center", maxWidth: 260 },
  alarmRoot: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 20, 0.88)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  alarmCard: {
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
    gap: 14,
    padding: spacing.xxl,
    ...shadows.glowCyan,
  },
  alarmOrb: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    alignItems: "center",
    justifyContent: "center",
  },
  alarmTitle: { fontSize: 22, fontWeight: "800", color: colors.textPrimary, textAlign: "center" },
  alarmSub: { fontSize: 13, color: colors.textMuted, textAlign: "center", lineHeight: 19 },
});
