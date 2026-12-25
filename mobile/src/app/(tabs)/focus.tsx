import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from "react-native";
import { useAudioPlayer } from "expo-audio";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import Animated from "react-native-reanimated";
import {
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Volume2,
} from "lucide-react-native";
import {
  AnimatedRing,
  Badge,
  Button,
  Chip,
  ConfirmDialog,
  GlassDivider,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionHeader,
  SegmentedRail,
  Toggle,
} from "@/components/ui";
import {
  FocusAlarmModal,
  FocusManualLogSheet,
  StrictLockdownModal,
} from "@/components/features/focus/FocusOverlays";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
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
import { enterSection, haptic } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

const HOLD_EXIT_MS = 3000;
const KEEP_AWAKE_TAG = "studyos-focus-timer";

export default function FocusScreen() {
  const { user, profile } = useAuth();
  const { isReducedMotion } = useMotion();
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

  // Refs to prevent stale closures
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
        showToast(`Logged ${mins}m of ${activeSubjectName}`, "success");
      } else {
        showToast(res.error ?? "Failed to log session.", "error");
      }
    } else if (isBreak) {
      showToast("Break finished — ready for your next block.", "info");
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

  // Apply Smart Plan prefill context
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

  // Android hardware back protection during strict lockdown
  useEffect(() => {
    if (!lockdownOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      haptic.warning();
      showToast("Hold 'Quit Session' for 3 seconds to exit lockdown.", "info");
      return true;
    });
    return () => sub.remove();
  }, [lockdownOpen, showToast]);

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
    haptic.press();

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
          showToast(`Saved ${elapsedMins}m partial progress`, "success");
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
    haptic.warning();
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
      showToast(`Logged ${mins}m study session`, "success");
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
      showToast("Session deleted", "info");
    } finally {
      setDeleting(false);
    }
  };

  const progress =
    plannedSeconds > 0 ? 1 - remainingSeconds / plannedSeconds : 0;
  const activeSeg: "pomodoro" | "deep" | "sprint" | "break" =
    presetId === "custom" ? "pomodoro" : presetId;

  return (
    <Screen
      scroll
      auroraIntensity="focus"
      auroraBreathing={isRunning}
      provideBlurTarget
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      bottomInsetSpace={spacing.dockClearance + 12}
      contentContainerStyle={styles.content}
    >
      <Animated.View entering={enterSection(0, isReducedMotion)} style={styles.headerRow}>
        <View style={styles.flex1}>
          <Text style={styles.overline}>SANCTUARY</Text>
          <Text style={styles.title}>Focus</Text>
          <Text style={styles.subtitle}>
            {formatDurationCompact(analytics.focusedTodayMinutes)} today ·{" "}
            {formatDurationCompact(analytics.focusedWeekMinutes)} this week
          </Text>
        </View>
        <SecondaryButton
          title="Log"
          pill
          size="sm"
          icon={<Plus size={14} color={colors.cyan} />}
          onPress={() => {
            setManualSubjectId(selectedSubjectId);
            setManualOpen(true);
          }}
        />
      </Animated.View>

      {/* Mode Switcher Rail */}
      <Animated.View entering={enterSection(1, isReducedMotion)}>
        <SegmentedRail<"pomodoro" | "deep" | "sprint" | "break">
          value={activeSeg}
          onChange={selectPreset}
          options={[
            { value: "pomodoro", label: `${defaultFocusMins}m` },
            { value: "deep", label: "Deep 50m" },
            { value: "sprint", label: "15m" },
            { value: "break", label: `Break ${defaultBreakMins}m` },
          ]}
        />
      </Animated.View>

      {/* Luminous Crystal Timer Sanctuary */}
      <Animated.View entering={enterSection(2, isReducedMotion)}>
        <GlassSurface
          material="crystal"
          borderRadius={radius.xxl}
          blurIntensity={18}
          contentStyle={styles.timerCard}
        >
          <View style={styles.badgeRow}>
            <Badge
              label={isBreak ? "RECOVERY BREAK" : activeSubjectName.toUpperCase()}
              variant={isBreak ? "emerald" : "cyan"}
            />
            {strictMode && !isBreak ? (
              <Badge
                label="Lockdown"
                variant="violet"
                icon={<ShieldCheck size={11} color={colors.violetBright} />}
              />
            ) : null}
          </View>

          <AnimatedRing
            progress={progress}
            size={224}
            strokeWidth={11}
            mode="timer"
            startColor={isBreak ? colors.emerald : colors.violet}
            endColor={colors.cyan}
          >
            <Text maxFontSizeMultiplier={1.1} style={styles.clock}>
              {formatClockMMSS(remainingSeconds)}
            </Text>
            <Text style={styles.clockSub}>
              {isRunning
                ? isBreak
                  ? "Recover calmly"
                  : "In deep focus"
                : isPaused
                  ? "Paused"
                  : `${Math.round(plannedSeconds / 60)} min block`}
            </Text>
          </AnimatedRing>

          {goalNote.trim() ? (
            <Text style={styles.goalPreview} numberOfLines={2}>
              “{goalNote.trim()}”
            </Text>
          ) : null}

          <View style={styles.controlsRow}>
            {isRunning ? (
              <SecondaryButton
                title="Pause"
                pill
                size="lg"
                icon={<Pause size={17} color={colors.textPrimary} />}
                onPress={handlePause}
                style={styles.flex2}
              />
            ) : (
              <Button
                title={
                  isPaused
                    ? "Resume Focus"
                    : isBreak
                      ? "Start Break"
                      : "Start Focus"
                }
                pill
                size="lg"
                variant={isBreak ? "emerald" : "primary"}
                icon={<Play size={17} color="#FFFFFF" fill="#FFFFFF" />}
                onPress={handleStart}
                style={styles.flex2}
              />
            )}
            <SecondaryButton
              title="Reset"
              pill
              size="lg"
              icon={<RotateCcw size={16} color={colors.textSecondary} />}
              onPress={() => guardedSwitch(() => finishAndReset(false))}
              style={styles.flex1}
            />
          </View>
        </GlassSurface>
      </Animated.View>

      {/* Session Setup Panel */}
      <Animated.View entering={enterSection(3, isReducedMotion)}>
        <GlassSurface
          material="obsidian"
          borderRadius={radius.xl}
          blurIntensity={0}
          contentStyle={styles.configCard}
        >
          <Text style={styles.configHeading}>Session Setup</Text>

          <View style={styles.customRow}>
            <GlassInput
              label="Custom Minutes (1–180)"
              value={customMinutes}
              onChangeText={setCustomMinutes}
              keyboardType="number-pad"
              containerStyle={styles.flex1}
            />
            <SecondaryButton
              title="Set"
              pill
              onPress={applyCustomMinutes}
              style={styles.setBtn}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Linked Subject</Text>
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

          <GlassInput
            label="Session Goal (Optional)"
            placeholder="Finish 15 integration questions..."
            value={goalNote}
            onChangeText={setGoalNote}
          />

          <GlassDivider fadeEdges />

          <View style={styles.switchRow}>
            <View style={styles.flex1}>
              <View style={styles.iconLine}>
                <ShieldCheck size={15} color={colors.violetBright} />
                <Text style={styles.switchTitle}>Strict Lockdown</Text>
              </View>
              <Text style={styles.switchSub}>
                Fullscreen shield, back-button block & strike counter.
              </Text>
            </View>
            <Toggle
              value={strictMode}
              onValueChange={setStrictMode}
              accessibilityLabel="Strict lockdown"
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.flex1}>
              <View style={styles.iconLine}>
                <Volume2 size={15} color={colors.cyan} />
                <Text style={styles.switchTitle}>Completion Alarm</Text>
              </View>
              <Text style={styles.switchSub}>
                Plays chime + vibration when timer hits 00:00.
              </Text>
            </View>
            <Toggle
              value={alarmEnabled}
              onValueChange={setAlarmEnabled}
              accentColor={colors.cyanDark}
              accessibilityLabel="Completion alarm sound"
            />
          </View>
        </GlassSurface>
      </Animated.View>

      {/* Open Hairline Recent Sessions */}
      <View style={styles.recentSection}>
        <SectionHeader
          overline="HISTORY"
          title={`Recent Sessions (${analytics.totalSessionsCount})`}
        />
        {sessions.length === 0 ? (
          <Text style={styles.emptyText}>
            Complete a focus session or tap Log to record offline study time.
          </Text>
        ) : (
          <View style={styles.recentList}>
            {sessions.slice(0, 12).map((sess, idx) => {
              const sub = sess.subjectId ? subjectById.get(sess.subjectId) : null;
              const pal = SUBJECT_PALETTES[sub?.color ?? "violet"];
              const dKey = getDateKeyInTimeZone(new Date(sess.startedAt), timeZone);
              return (
                <View key={sess.id}>
                  <View style={styles.sessRow}>
                    <View style={[styles.sessDot, { backgroundColor: pal.hex }]} />
                    <View style={styles.flex1}>
                      <Text style={styles.sessTitle} numberOfLines={1}>
                        {sub?.name ?? "General Study"}
                      </Text>
                      <Text style={styles.sessMeta}>{formatShortDate(dKey)}</Text>
                    </View>
                    <Text style={styles.sessDuration}>
                      {formatDurationCompact(sess.durationMinutes)}
                    </Text>
                    <Pressable
                      onPress={() => setDeleteTargetId(sess.id)}
                      hitSlop={10}
                      accessibilityLabel={`Delete ${sess.durationMinutes} minute session`}
                    >
                      <Trash2 size={15} color={colors.textSubtle} />
                    </Pressable>
                  </View>
                  {idx < Math.min(sessions.length, 12) - 1 ? (
                    <GlassDivider inset={18} />
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </View>

      <StrictLockdownModal
        visible={lockdownOpen}
        activeSubjectName={activeSubjectName}
        goalNote={goalNote}
        progress={progress}
        remainingSeconds={remainingSeconds}
        strikes={strikes}
        holdProgress={holdProgress}
        onRequestClose={() =>
          showToast("Hold 'Quit Session' for 3s to exit lockdown.", "info")
        }
        onBeginHoldExit={beginHoldExit}
        onCancelHoldExit={cancelHoldExit}
      />

      <FocusAlarmModal
        visible={alarmRinging}
        isBreak={isBreak}
        plannedSeconds={plannedSeconds}
        activeSubjectName={activeSubjectName}
        onStop={stopAlarm}
      />

      <FocusManualLogSheet
        visible={manualOpen}
        onClose={() => setManualOpen(false)}
        manualMinutes={manualMinutes}
        onChangeMinutes={setManualMinutes}
        manualSubjectId={manualSubjectId}
        onSelectSubject={setManualSubjectId}
        subjects={subjects}
        saving={loggingManual}
        onSave={handleManualLog}
      />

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
            : `You already focused for ${switchWarning?.elapsedMins ?? 0} min. Save partial progress before switching?`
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
  content: { gap: spacing.lg, paddingTop: spacing.xs },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.cyan,
    letterSpacing: 1.3,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 28,
    lineHeight: 33,
    color: colors.textPrimary,
    letterSpacing: -0.7,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  timerCard: {
    alignItems: "center",
    gap: spacing.lg,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  clock: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 44,
    lineHeight: 50,
    color: colors.textPrimary,
    letterSpacing: -1.4,
    fontVariant: ["tabular-nums"],
  },
  clockSub: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  goalPreview: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    color: colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: 14,
  },
  controlsRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
  configCard: {
    padding: spacing.xl,
    gap: spacing.md + 2,
  },
  configHeading: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15.5,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  customRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  setBtn: {
    height: 50,
  },
  fieldGroup: { gap: 8 },
  fieldLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  switchTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  switchSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 1,
  },
  recentSection: { gap: 10 },
  recentList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  sessRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },
  sessDot: { width: 7, height: 7, borderRadius: 4 },
  sessTitle: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 14,
    color: colors.textPrimary,
  },
  sessMeta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textSubtle,
    fontVariant: ["tabular-nums"],
  },
  sessDuration: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13,
    color: colors.cyan,
    fontVariant: ["tabular-nums"],
  },
  emptyText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textMuted,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
});
