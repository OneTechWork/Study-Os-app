import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  TrendingUp,
} from "lucide-react-native";
import {
  AppHeader,
  GlassCard,
  Screen,
  SectionHeader,
} from "@/components/ui";
import {
  ConsistencyHeatmap90,
  SubjectDonutChart,
  WeeklyBarChart,
} from "@/components/charts/StudyCharts";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatDurationCompact } from "@/lib/date-utils";
import { colors, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

export default function AnalyticsScreen() {
  const { analytics, refreshing, refreshWorkspace } = useWorkspace();

  // Honest daily average divides by days elapsed this week (1..7), not hardcoded 7 on Monday!
  const daysElapsedThisWeek = Math.max(1, analytics.todayMondayIdx + 1);
  const dailyAverageMinutes = Math.round(
    analytics.focusedWeekMinutes / daysElapsedThisWeek,
  );

  const taskTotalToday =
    analytics.pendingTasksCount + analytics.completedTasksCount;
  const taskCompletionPct =
    taskTotalToday > 0
      ? Math.round((analytics.completedTasksCount / taskTotalToday) * 100)
      : 0;

  const donutSlices = useMemo(() => {
    const list = analytics.subjectBreakdown
      .filter((s) => s.completedMinutesThisWeek > 0)
      .sort((a, b) => b.completedMinutesThisWeek - a.completedMinutesThisWeek)
      .map((s) => ({
        id: s.id,
        label: s.name,
        value: s.completedMinutesThisWeek,
        color: SUBJECT_PALETTES[s.color].hex,
      }));
    if (analytics.generalStudyMinutesThisWeek > 0) {
      list.push({
        id: "general",
        label: "General Study",
        value: analytics.generalStudyMinutesThisWeek,
        color: "#64748B",
      });
    }
    return list;
  }, [analytics.subjectBreakdown, analytics.generalStudyMinutesThisWeek]);

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      contentContainerStyle={styles.content}
    >
      <AppHeader
        title="Deep Analytics"
        subtitle={`Synced in ${analytics.timeZone}`}
      />

      {/* Top 4 KPIs */}
      <View style={styles.grid}>
        <GlassCard style={styles.kpi}>
          <Clock size={17} color={colors.cyan} />
          <Text style={styles.kpiVal}>
            {formatDurationCompact(analytics.focusedWeekMinutes)}
          </Text>
          <Text style={styles.kpiLabel}>Weekly Total</Text>
        </GlassCard>
        <GlassCard style={styles.kpi}>
          <TrendingUp size={17} color={colors.violetBright} />
          <Text style={styles.kpiVal}>
            {formatDurationCompact(dailyAverageMinutes)}
          </Text>
          <Text style={styles.kpiLabel}>Daily Avg (this wk)</Text>
        </GlassCard>
        <GlassCard style={styles.kpi}>
          <Flame size={17} color={colors.amberBright} />
          <Text style={styles.kpiVal}>{analytics.studyStreakDays}d</Text>
          <Text style={styles.kpiLabel}>Current Streak</Text>
        </GlassCard>
        <GlassCard style={styles.kpi}>
          <Award size={17} color={colors.emeraldBright} />
          <Text style={styles.kpiVal}>{analytics.bestStreakDays}d</Text>
          <Text style={styles.kpiLabel}>Best Streak</Text>
        </GlassCard>
      </View>

      {/* Weekly Bar Chart */}
      <SectionHeader title="Mon–Sun Study Time" />
      <GlassCard>
        <WeeklyBarChart
          data={analytics.currentWeekDays}
          dailyGoalHours={analytics.dailyGoalHours}
          todayKey={analytics.todayKey}
          height={172}
        />
      </GlassCard>

      {/* Subject Distribution */}
      <SectionHeader title="Subject Distribution (This Week)" />
      <GlassCard>
        <SubjectDonutChart
          slices={donutSlices}
          centerValue={formatDurationCompact(analytics.focusedWeekMinutes)}
          centerLabel="this week"
        />
      </GlassCard>

      {/* All-Time Summary Strip */}
      <SectionHeader title="Lifetime Focus Metrics" />
      <GlassCard style={styles.summaryRow}>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryNum}>
            {formatDurationCompact(analytics.totalFocusMinutesAllTime)}
          </Text>
          <Text style={styles.summaryLabel}>All-Time</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryCol}>
          <Text style={styles.summaryNum}>{analytics.totalSessionsCount}</Text>
          <Text style={styles.summaryLabel}>Sessions</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryCol}>
          <Text style={styles.summaryNum}>{analytics.averageSessionMinutes}m</Text>
          <Text style={styles.summaryLabel}>Avg Block</Text>
        </View>
      </GlassCard>

      {/* Task Completion Summary */}
      <SectionHeader title="Today's Task Adherence" />
      <GlassCard style={styles.taskCard}>
        <View style={styles.taskTop}>
          <CheckCircle2 size={18} color={colors.emeraldBright} />
          <Text style={styles.taskTitle}>
            {analytics.completedTasksCount} of {taskTotalToday} tasks completed
          </Text>
          <Text style={styles.taskPct}>{taskCompletionPct}%</Text>
        </View>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              { width: `${taskCompletionPct}%`, backgroundColor: colors.emerald },
            ]}
          />
        </View>
      </GlassCard>

      {/* Subject Weekly Target Adherence */}
      {analytics.subjectBreakdown.length > 0 ? (
        <>
          <SectionHeader title="Weekly Subject Targets" />
          <GlassCard style={styles.subjectsCard}>
            {analytics.subjectBreakdown.map((sub) => {
              const pal = SUBJECT_PALETTES[sub.color];
              return (
                <View key={sub.id} style={styles.subRow}>
                  <View style={styles.subMeta}>
                    <View style={styles.subLeft}>
                      <View
                        style={[styles.dot, { backgroundColor: pal.hex }]}
                      />
                      <Text style={styles.subName} numberOfLines={1}>
                        {sub.name}
                      </Text>
                    </View>
                    <Text style={styles.subHours}>
                      {sub.completedHoursThisWeek}h / {sub.targetHoursPerWeek}h ({sub.completionPercent}%)
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${sub.completionPercent}%`, backgroundColor: pal.hex },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </GlassCard>
        </>
      ) : null}

      {/* 90-Day Heatmap */}
      <SectionHeader
        title={`90-Day Heatmap (${analytics.activeDaysLast90} active)`}
      />
      <GlassCard>
        <ConsistencyHeatmap90 days={analytics.last90Days} />
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpi: { width: "48.4%", gap: 5, padding: 14 },
  kpiVal: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  kpiLabel: { fontSize: 11, fontWeight: "600", color: colors.textMuted },
  summaryRow: { flexDirection: "row", alignItems: "center", paddingVertical: 16 },
  summaryCol: { flex: 1, alignItems: "center", gap: 3 },
  summaryNum: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  summaryLabel: { fontSize: 11, color: colors.textMuted, fontWeight: "600" },
  divider: { width: 1, height: 30, backgroundColor: colors.borderSubtle },
  taskCard: { gap: 10 },
  taskTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  taskTitle: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.textPrimary },
  taskPct: { fontSize: 13, fontWeight: "800", color: colors.emeraldBright },
  subjectsCard: { gap: 14 },
  subRow: { gap: 6 },
  subMeta: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  subLeft: { flexDirection: "row", alignItems: "center", gap: 7, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  subName: { fontSize: 13, fontWeight: "600", color: colors.textPrimary, flexShrink: 1 },
  subHours: { fontSize: 11, fontWeight: "600", color: colors.textMuted, fontVariant: ["tabular-nums"] },
  track: { height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 4 },
});
