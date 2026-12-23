import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import {
  CheckCircle2,
  Coffee,
  Flame,
  RefreshCw,
  Sparkles,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  Button,
  Chip,
  GlassCard,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { createTask } from "@/lib/api";
import { SMART_PLAN_HOURS_OPTIONS } from "@/lib/constants";
import { getZonedDateParts } from "@/lib/date-utils";
import { generateSmartPlan } from "@/lib/smart-plan-logic";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

export default function SmartPlanScreen() {
  const { user } = useAuth();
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
      // Deduplicate against ALL tasks (fixes web audit bug that only checked priorityTasks!)
      const existingTitles = new Set(
        tasks.map((t) => t.title.trim().toLowerCase()),
      );
      const toCreate = studyBlocks.filter(
        (b) => !existingTitles.has(b.title.trim().toLowerCase()),
      );

      if (toCreate.length === 0) {
        showToast("All plan blocks are already in your Tasks!", "info");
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
        showToast(`Saved ${okCount} blocks to today's Tasks!`, "success");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleLaunchFocus = (block: (typeof blocks)[number]) => {
    // Pass exact subject, duration & goal to Focus Mode (fixes web audit bug!)
    setFocusPrefill({
      subjectId: block.subjectId,
      minutes: block.durationMinutes,
      goal: block.title,
    });
    router.replace("/(tabs)/focus");
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <AppHeader
        title="Smart Study Plan"
        subtitle="Ranked by exams, overdue tasks & lagging subjects"
      />

      <GlassCard variant="highlight" style={styles.pickerCard}>
        <View style={styles.pickerHeader}>
          <Sparkles size={16} color={colors.cyan} />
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
          <Button
            title="Regenerate"
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={14} color={colors.textSecondary} />}
            onPress={() => setShuffleSeed((s) => s + 1)}
            style={styles.flex1}
          />
          <Button
            title="Save All to Tasks"
            size="sm"
            loading={saving}
            icon={<CheckCircle2 size={14} color="#fff" />}
            onPress={handleSaveToTasks}
            style={styles.flex2}
          />
        </View>
      </GlassCard>

      <View style={styles.timeline}>
        {blocks.map((block) => {
          const isBreak = block.kind === "break";
          const pal = SUBJECT_PALETTES[block.color];
          return (
            <GlassCard
              key={block.id}
              variant={isBreak ? "emerald" : "default"}
              style={styles.blockCard}
            >
              <View style={[styles.stripe, { backgroundColor: pal.hex }]} />
              <View style={styles.flex1}>
                <View style={styles.blockTop}>
                  <Text style={styles.timeText}>
                    {block.startTimeLabel} – {block.endTimeLabel}
                  </Text>
                  <Badge
                    label={`${block.durationMinutes}m`}
                    variant={isBreak ? "emerald" : "violet"}
                  />
                </View>
                <Text style={styles.blockTitle} numberOfLines={2}>
                  {isBreak ? "Recovery Break" : block.title}
                </Text>
                <Text style={styles.blockReason}>{block.reason}</Text>
              </View>
              {isBreak ? (
                <Coffee size={20} color={colors.emeraldBright} />
              ) : (
                <Button
                  title="Focus"
                  size="sm"
                  variant="outline"
                  icon={<Flame size={13} color={colors.violetBright} />}
                  onPress={() => handleLaunchFocus(block)}
                />
              )}
            </GlassCard>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  pickerCard: { gap: spacing.md },
  pickerHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  pickerTitle: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionRow: { flexDirection: "row", gap: 10 },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  timeline: { gap: 10 },
  blockCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  stripe: { width: 4, alignSelf: "stretch", borderRadius: 2, minHeight: 46 },
  blockTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 },
  timeText: { fontSize: 11, fontWeight: "700", color: colors.cyan, fontVariant: ["tabular-nums"] },
  blockTitle: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  blockReason: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
