import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { Award, CheckCircle2, Clock, Flame, TrendingUp } from "lucide-react-native";
import {
  AnimatedCounter,
  AppHeader,
  GlassDivider,
  GlassSurface,
  ProgressBar,
  Screen,
  SectionHeader,
  SegmentedRail,
} from "@/components/ui";
import {
  ConsistencyHeatmap90,
  SubjectDonutChart,
  WeeklyBarChart,
} from "@/components/charts/StudyCharts";
import { useMotion } from "@/context/MotionContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatDurationCompact } from "@/lib/date-utils";
import { enterSection } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

type Range = "7d" | "14d" | "90d";

export default function AnalyticsScreen() {
  const { isReducedMotion } = useMotion();
  const { analytics, refreshing, refreshWorkspace } = useWorkspace();
  const [range, setRange] = useState<Range>("7d");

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

  const insightText = useMemo(() => {
    const topSub = [...analytics.subjectBreakdown].sort(
      (a, b) => b.completedMinutesThisWeek - a.completedMinutesThisWeek,
    )[0];
    if (analytics.studyStreakDays >= 7) {
      return `${analytics.studyStreakDays}-day streak active. ${topSub ? `${topSub.name} leads your week.` : "Consistency is compounding."}`;
    }
    if (analytics.focusedWeekMinutes === 0) {
      return "Start one 25-minute focus block today to light up your weekly rhythm.";
    }
    if (topSub && topSub.completedMinutesThisWeek > 0) {
      return `${topSub.name} accounts for your highest focus time this week — averaging ${formatDurationCompact(dailyAverageMinutes)}/day.`;
    }
    return `Averaging ${formatDurationCompact(dailyAverageMinutes)} per day so far this week.`;
  }, [analytics, dailyAverageMinutes]);

  const chartData =
    range === "14d" ? analytics.last14Days.slice(-7) : analytics.currentWeekDays;

  return (
    <Screen
      scroll
      provideBlurTarget
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="TELEMETRY"
          title="Analytics"
          subtitle={`Synced in ${analytics.timeZone}`}
        />
      }
    >
      {/* Editorial Insight Banner */}
      <Animated.View entering={enterSection(0, isReducedMotion)}>
        <GlassSurface
          material="aurora"
          borderRadius={radius.xl}
          blurIntensity={0}
          contentStyle={styles.insightBox}
        >
          <Text style={styles.insightOverline}>FOCUS INSIGHT</Text>
          <Text style={styles.insightText}>{insightText}</Text>
        </GlassSurface>
      </Animated.View>

      {/* Top 4 Tabular KPIs */}
      <Animated.View entering={enterSection(1, isReducedMotion)} style={styles.grid}>
        <GlassSurface material="obsidian" borderRadius={radius.lg} blurIntensity={0} contentStyle={styles.kpi}>
          <Clock size={16} color={colors.cyan} />
          <AnimatedCounter
            value={analytics.focusedWeekMinutes}
            formatter={(v) => formatDurationCompact(Math.round(v))}
            style={styles.kpiVal}
          />
          <Text style={styles.kpiLabel}>This Week</Text>
        </GlassSurface>
        <GlassSurface material="obsidian" borderRadius={radius.lg} blurIntensity={0} contentStyle={styles.kpi}>
          <TrendingUp size={16} color={colors.violetBright} />
          <AnimatedCounter
            value={dailyAverageMinutes}
            formatter={(v) => formatDurationCompact(Math.round(v))}
            style={styles.kpiVal}
          />
          <Text style={styles.kpiLabel}>Daily Avg</Text>
        </GlassSurface>
        <GlassSurface material="obsidian" borderRadius={radius.lg} blurIntensity={0} contentStyle={styles.kpi}>
          <Flame size={16} color={colors.amberBright} />
          <AnimatedCounter
            value={analytics.studyStreakDays}
            formatter={(v) => `${Math.round(v)}d`}
            style={styles.kpiVal}
          />
          <Text style={styles.kpiLabel}>Streak</Text>
        </GlassSurface>
        <GlassSurface material="obsidian" borderRadius={radius.lg} blurIntensity={0} contentStyle={styles.kpi}>
          <Award size={16} color={colors.emeraldBright} />
          <AnimatedCounter
            value={analytics.bestStreakDays}
            formatter={(v) => `${Math.round(v)}d`}
            style={styles.kpiVal}
          />
          <Text style={styles.kpiLabel}>Best Streak</Text>
        </GlassSurface>
      </Animated.View>

      {/* Timeframe Segmented Rail */}
      <SegmentedRail<Range>
        value={range}
        onChange={setRange}
        options={[
          { value: "7d", label: "7 Days" },
          { value: "14d", label: "Recent" },
          { value: "90d", label: "90D Map" },
        ]}
      />

      {range === "90d" ? (
        <Animated.View entering={enterSection(0, isReducedMotion)} style={styles.section}>
          <SectionHeader
            overline="CONSISTENCY"
            title={`90-Day Activity (${analytics.activeDaysLast90} active days)`}
          />
          <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.chartCard}>
            <ConsistencyHeatmap90 days={analytics.last90Days} />
          </GlassSurface>
        </Animated.View>
      ) : (
        <Animated.View entering={enterSection(0, isReducedMotion)} style={styles.section}>
          <SectionHeader
            overline={range === "7d" ? "CURRENT WEEK" : "LAST 7 ROLLING"}
            title={range === "7d" ? "Mon–Sun Focus Rhythm" : "Latest 7-Day Pace"}
          />
          <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.chartCard}>
            <WeeklyBarChart
              data={chartData}
              dailyGoalHours={analytics.dailyGoalHours}
              todayKey={analytics.todayKey}
              height={176}
            />
          </GlassSurface>
        </Animated.View>
      )}

      {/* Subject Distribution Donut */}
      <View style={styles.section}>
        <SectionHeader overline="BALANCE" title="Subject Distribution" />
        <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.chartCard}>
          <SubjectDonutChart
            slices={donutSlices}
            centerValue={formatDurationCompact(analytics.focusedWeekMinutes)}
            centerLabel="this week"
          />
        </GlassSurface>
      </View>

      {/* Lifetime Metrics Row */}
      <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.summaryRow}>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryNum}>
            {formatDurationCompact(analytics.totalFocusMinutesAllTime)}
          </Text>
          <Text style={styles.summaryLabel}>All-Time</Text>
        </View>
        <View style={styles.vDiv} />
        <View style={styles.summaryCol}>
          <Text style={styles.summaryNum}>{analytics.totalSessionsCount}</Text>
          <Text style={styles.summaryLabel}>Sessions</Text>
        </View>
        <View style={styles.vDiv} />
        <View style={styles.summaryCol}>
          <Text style={styles.summaryNum}>{analytics.averageSessionMinutes}m</Text>
          <Text style={styles.summaryLabel}>Avg Block</Text>
        </View>
      </GlassSurface>

      {/* Today's Task Adherence */}
      <View style={styles.section}>
        <SectionHeader overline="EXECUTION" title="Today's Task Adherence" />
        <View style={styles.taskBlock}>
          <View style={styles.taskTop}>
            <CheckCircle2 size={17} color={colors.emeraldBright} />
            <Text style={styles.taskTitle}>
              {analytics.completedTasksCount} of {taskTotalToday} tasks completed
            </Text>
            <Text style={styles.taskPct}>{taskCompletionPct}%</Text>
          </View>
          <ProgressBar
            progress={taskCompletionPct / 100}
            height={4.5}
            color={colors.emeraldBright}
          />
        </View>
      </View>

      {/* Weekly Subject Targets */}
      {analytics.subjectBreakdown.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader overline="GOALS" title="Weekly Subject Targets" />
          <View style={styles.subList}>
            {analytics.subjectBreakdown.map((sub, idx) => {
              const pal = SUBJECT_PALETTES[sub.color];
              return (
                <View key={sub.id}>
                  <View style={styles.subRow}>
                    <View style={styles.subMeta}>
                      <View style={styles.subLeft}>
                        <View style={[styles.dot, { backgroundColor: pal.hex }]} />
                        <Text style={styles.subName} numberOfLines={1}>
                          {sub.name}
                        </Text>
                      </View>
                      <Text style={styles.subHours}>
                        {sub.completedHoursThisWeek}h / {sub.targetHoursPerWeek}h
                      </Text>
                    </View>
                    <ProgressBar
                      progress={sub.completionPercent / 100}
                      height={4}
                      color={pal.hex}
                    />
                  </View>
                  {idx < analytics.subjectBreakdown.length - 1 ? (
                    <GlassDivider />
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Always show heatmap compactly when viewing 7d/14d */}
      {range !== "90d" ? (
        <View style={styles.section}>
          <SectionHeader
            overline="HABIT TRAIL"
            title={`90-Day Heatmap (${analytics.activeDaysLast90} active)`}
          />
          <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.chartCard}>
            <ConsistencyHeatmap90 days={analytics.last90Days} />
          </GlassSurface>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  insightBox: { padding: spacing.lg, gap: 5 },
  insightOverline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.cyan,
    letterSpacing: 1.25,
  },
  insightText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpi: { width: "48.4%", gap: 5, padding: 15 },
  kpiVal: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 22,
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  kpiLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11.5,
    color: colors.textMuted,
  },
  section: { gap: 10 },
  chartCard: { padding: 16 },
  summaryRow: { flexDirection: "row", alignItems: "center", paddingVertical: 16 },
  summaryCol: { flex: 1, alignItems: "center", gap: 2 },
  summaryNum: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  summaryLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    color: colors.textMuted,
  },
  vDiv: { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: colors.divider },
  taskBlock: {
    gap: 10,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  taskTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  taskTitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  taskPct: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
    color: colors.emeraldBright,
    fontVariant: ["tabular-nums"],
  },
  subList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  subRow: { paddingVertical: 12, gap: 8 },
  subMeta: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  subLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  subName: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subHours: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
});
