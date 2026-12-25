import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import {
  CheckCircle2,
  Coffee,
  Play,
  RefreshCw,
  Sparkles,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  Chip,
  EmptyState,
  GlassSurface,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { createTask } from "@/lib/api";
import { SMART_PLAN_HOURS_OPTIONS } from "@/lib/constants";
import { getZonedDateParts } from "@/lib/date-utils";
import { generateSmartPlan } from "@/lib/smart-plan-logic";
import { enterSection } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function SmartPlanScreen() {
  const { user } = useAuth();
  const { isReducedMotion } = useMotion();
  const {
    analytics,
    tasks,
    exams,
    timeZone,
    refreshWorkspace,
    setFocusPrefill,
  } = useWorkspace();
  const { showToast } = useToast();

  const [hours, setHours] = useState(3);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [saving, setSaving] = useState(false);

  const startClockMinutes = useMemo(() => {
    const parts = getZonedDateParts(new Date(), timeZone);
    return Math.ceil((parts.hour * 60 + parts.minute) / 5) * 5;
  }, [timeZone, shuffleSeed]);

  const blocks = useMemo(
    () =>
      generateSmartPlan({
        availableHours: hours,
        shuffleSeed,
        todayKey: analytics.todayKey,
        todayMondayIdx: analytics.todayMondayIdx,
        startMinutesFromMidnight: startClockMinutes,
        subjects: analytics.subjectBreakdown,
        tasks,
        exams,
      }),
    [
      hours,
      shuffleSeed,
      analytics.todayKey,
      analytics.todayMondayIdx,
      analytics.subjectBreakdown,
      startClockMinutes,
      tasks,
      exams,
    ],
  );

  const studyBlocks = blocks.filter((b) => b.kind !== "break");

  const handleSaveToTasks = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const existingTitles = new Set(
        tasks.map((t) => t.title.trim().toLowerCase()),
      );
      const toCreate = studyBlocks.filter(
        (b) => !existingTitles.has(b.title.trim().toLowerCase()),
      );

      if (toCreate.length === 0) {
        showToast("All plan blocks are already in your Tasks.", "info");
        return;
      }

      const results = await Promise.allSettled(
        toCreate.map((b) =>
          createTask(user.id, {
            title: b.title,
            description: `${b.durationMinutes}m · ${b.reason}`,
            subjectId: b.subjectId,
            dueDate: analytics.todayKey,
            priority: b.kind === "exam" ? "high" : "medium",
            status: "pending",
            todayKey: analytics.todayKey,
          }),
        ),
      );

      const okCount = results.filter(
        (r) => r.status === "fulfilled" && r.value.success,
      ).length;
      const failCount = toCreate.length - okCount;

      await refreshWorkspace({ silent: true });
      if (failCount > 0) {
        showToast(`Added ${okCount} tasks (${failCount} failed).`, "info");
      } else {
        showToast(`Saved ${okCount} blocks to today's Tasks`, "success");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleLaunchFocus = (block: (typeof blocks)[number]) => {
    setFocusPrefill({
      subjectId: block.subjectId,
      minutes: block.durationMinutes,
      goal: block.title,
    });
    router.replace("/(tabs)/focus");
  };

  return (
    <Screen
      scroll
      provideBlurTarget
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="INTELLIGENCE"
          title="Smart Study Plan"
          subtitle="Prioritized by exams, overdue tasks & lagging subjects"
        />
      }
    >
      <Animated.View entering={enterSection(0, isReducedMotion)}>
        <GlassSurface
          material="aurora"
          borderRadius={radius.xl}
          blurIntensity={16}
          contentStyle={styles.pickerInner}
        >
          <View style={styles.pickerHeader}>
            <Sparkles size={15} color={colors.cyan} />
            <Text style={styles.pickerTitle}>Available study time today</Text>
          </View>
          <View style={styles.chipRow}>
            {SMART_PLAN_HOURS_OPTIONS.map((h) => (
              <Chip
                key={h}
                label={`${h}h`}
                selected={hours === h}
                onPress={() => setHours(h)}
              />
            ))}
          </View>
          <View style={styles.actionRow}>
            <SecondaryButton
              title="Shuffle"
              pill
              size="sm"
              icon={<RefreshCw size={14} color={colors.textSecondary} />}
              onPress={() => setShuffleSeed((s) => s + 1)}
              style={styles.flex1}
            />
            <PrimaryButton
              title="Save All to Tasks"
              pill
              size="sm"
              loading={saving}
              icon={<CheckCircle2 size={14} color="#FFFFFF" />}
              onPress={handleSaveToTasks}
              style={styles.flex2}
            />
          </View>
        </GlassSurface>
      </Animated.View>

      {blocks.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={24} color={colors.cyan} />}
          title="No blocks generated yet"
          description="Add subjects, tasks, or an upcoming exam so StudyOS can craft your optimal schedule."
        />
      ) : (
        <View style={styles.timeline}>
          {blocks.map((block, idx) => {
            const isBreak = block.kind === "break";
            const pal = SUBJECT_PALETTES[block.color];
            return (
              <Animated.View
                key={block.id}
                entering={enterSection(Math.min(idx + 1, 5), isReducedMotion)}
                style={styles.timelineRow}
              >
                <View style={styles.railCol}>
                  <View
                    style={[
                      styles.railDot,
                      { backgroundColor: isBreak ? colors.emeraldBright : pal.hex },
                    ]}
                  />
                  {idx < blocks.length - 1 ? <View style={styles.railLine} /> : null}
                </View>

                <GlassSurface
                  material={isBreak ? "emerald" : "obsidian"}
                  borderRadius={radius.xl}
                  blurIntensity={0}
                  style={styles.blockOuter}
                  contentStyle={styles.blockInner}
                >
                  <View style={styles.flex1}>
                    <View style={styles.blockTop}>
                      <Text style={styles.timeText}>
                        {block.startTimeLabel} – {block.endTimeLabel}
                      </Text>
                      <Badge
                        label={`${block.durationMinutes}m`}
                        variant={isBreak ? "emerald" : "neutral"}
                      />
                    </View>
                    <Text style={styles.blockTitle} numberOfLines={2}>
                      {isBreak ? "Recovery Break" : block.title}
                    </Text>
                    <Text style={styles.blockReason}>{block.reason}</Text>
                  </View>

                  {isBreak ? (
                    <Coffee size={19} color={colors.emeraldBright} />
                  ) : (
                    <SecondaryButton
                      title="Focus"
                      pill
                      size="sm"
                      icon={<Play size={12} color={colors.cyan} fill={colors.cyan} />}
                      onPress={() => handleLaunchFocus(block)}
                    />
                  )}
                </GlassSurface>
              </Animated.View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  pickerInner: { padding: spacing.lg, gap: spacing.md },
  pickerHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  pickerTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionRow: { flexDirection: "row", gap: 10 },
  flex1: { flex: 1 },
  flex2: { flex: 1.8 },
  timeline: { gap: 0 },
  timelineRow: { flexDirection: "row", gap: 12, marginBottom: 12 },
  railCol: { width: 12, alignItems: "center", paddingTop: 20 },
  railDot: { width: 8, height: 8, borderRadius: 4 },
  railLine: {
    flex: 1,
    width: 1,
    backgroundColor: colors.divider,
    marginTop: 6,
    marginBottom: -26,
  },
  blockOuter: { flex: 1 },
  blockInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
  },
  blockTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  timeText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11.5,
    color: colors.cyan,
    fontVariant: ["tabular-nums"],
  },
  blockTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  blockReason: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 3,
  },
});
