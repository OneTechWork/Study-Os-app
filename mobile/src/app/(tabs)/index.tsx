import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import {
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  Flame,
  GraduationCap,
  Share2,
  Sparkles,
  Target,
} from "lucide-react-native";
import {
  Badge,
  Button,
  Chip,
  EmptyState,
  GlassCard,
  Screen,
  SectionHeader,
} from "@/components/ui";
import {
  ConsistencyHeatmap90,
  ProgressRing,
  SubjectDonutChart,
  WeeklyBarChart,
} from "@/components/charts/StudyCharts";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  formatDurationCompact,
  formatShortDate,
  formatTime12h,
  getDaysDifferenceFromKeys,
  getInitials,
  getTimeGreeting,
  getZonedDateParts,
} from "@/lib/date-utils";
import { isTaskCompletedOnDate } from "@/lib/tasks-logic";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

export default function DashboardScreen() {
  const { profile } = useAuth();
  const {
    refreshing,
    refreshWorkspace,
    analytics,
    subjects,
    unreadCount,
    toggleTaskOptimistic,
  } = useWorkspace();
  const { showToast } = useToast();

  const [feedTab, setFeedTab] = useState<"tasks" | "classes">("tasks");

  const localNowParts = getZonedDateParts(new Date(), analytics.timeZone);
  const greeting = getTimeGreeting(localNowParts.hour);
  const firstName = (profile?.fullName || "Student").split(/\s+/)[0];
  const avatarPalette = SUBJECT_PALETTES[profile?.avatarColor ?? "violet"];

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const dailyGoalMinutes = Math.round(analytics.dailyGoalHours * 60);
  const dailyProgress =
    dailyGoalMinutes > 0 ? analytics.focusedTodayMinutes / dailyGoalMinutes : 0;

  // Consistent donut data including General Study
  const donutSlices = useMemo(() => {
    const list = analytics.subjectBreakdown
      .filter((s) => s.completedMinutesThisWeek > 0)
      .sort((a, b) => b.completedMinutesThisWeek - a.completedMinutesThisWeek)
      .slice(0, 5)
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

  const nextExam = analytics.upcomingExams[0] ?? null;

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      bottomInsetSpace={112}
      contentContainerStyle={styles.content}
    >
      {/* Top Greeting Header */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.push("/profile")}
          style={[
            styles.avatar,
            { backgroundColor: avatarPalette.soft, borderColor: avatarPalette.border },
          ]}
        >
          <Text style={[styles.avatarText, { color: avatarPalette.bright }]}>
            {getInitials(profile?.fullName || "SO")}
          </Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.greeting}>{greeting},</Text>
          <Text style={styles.userName} numberOfLines={1}>
            {firstName}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push("/share-card")}
            accessibilityRole="button"
            accessibilityLabel="Share study card"
            style={styles.iconBtn}
          >
            <Share2 size={18} color={colors.textSecondary} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/notifications")}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            style={styles.iconBtn}
          >
            <Bell size={18} color={colors.textSecondary} />
            {unreadCount > 0 ? <View style={styles.notifDot} /> : null}
          </Pressable>
        </View>
      </View>

      {/* Hero Daily Goal Progress Card */}
      <GlassCard variant="highlight" style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroInfo}>
            <View style={styles.streakRow}>
              <Badge
                label={`${analytics.studyStreakDays}d streak`}
                variant={analytics.studyStreakDays > 0 ? "amber" : "neutral"}
                icon={<Flame size={12} color={colors.amberBright} />}
              />
              {profile?.connectedInstitutes.length ? (
                <Badge label="Coaching Synced" variant="cyan" />
              ) : null}
            </View>
            <Text style={styles.heroTitle}>
              {formatDurationCompact(analytics.focusedTodayMinutes)} today
            </Text>
            <Text style={styles.heroSub}>
              Goal: {analytics.dailyGoalHours}h ·{" "}
              {analytics.focusedTodayMinutes >= dailyGoalMinutes
                ? "Daily target crushed!"
                : `${formatDurationCompact(dailyGoalMinutes - analytics.focusedTodayMinutes)} remaining`}
            </Text>
          </View>
          <ProgressRing
            progress={dailyProgress}
            size={84}
            strokeWidth={8}
            centerTitle={`${Math.min(999, Math.round(dailyProgress * 100))}%`}
            centerSubtitle="today"
          />
        </View>

        <View style={styles.heroActions}>
          <Button
            title="Start Focus"
            onPress={() => router.push("/(tabs)/focus")}
            icon={<Flame size={15} color="#fff" />}
            size="sm"
            style={styles.flex1}
          />
          <Button
            title="Smart Plan"
            variant="secondary"
            onPress={() => router.push("/smart-plan")}
            icon={<Sparkles size={15} color={colors.cyan} />}
            size="sm"
            style={styles.flex1}
          />
        </View>
      </GlassCard>

      {/* 4 KPI Grid */}
      <View style={styles.kpiGrid}>
        <GlassCard style={styles.kpiCard} onPress={() => router.push("/analytics")}>
          <Clock size={16} color={colors.cyan} />
          <Text style={styles.kpiVal}>
            {formatDurationCompact(analytics.focusedWeekMinutes)}
          </Text>
          <Text style={styles.kpiLabel}>This Week</Text>
        </GlassCard>
        <GlassCard style={styles.kpiCard} onPress={() => router.push("/(tabs)/tasks")}>
          <Target size={16} color={colors.violetBright} />
          <Text style={styles.kpiVal}>{analytics.pendingTasksCount}</Text>
          <Text style={styles.kpiLabel}>
            {analytics.overdueTasksCount > 0
              ? `${analytics.overdueTasksCount} Overdue`
              : "Pending Tasks"}
          </Text>
        </GlassCard>
        <GlassCard style={styles.kpiCard} onPress={() => router.push("/exams")}>
          <GraduationCap size={16} color={colors.amberBright} />
          <Text style={styles.kpiVal}>{analytics.upcomingExamsCount}</Text>
          <Text style={styles.kpiLabel}>Upcoming Exams</Text>
        </GlassCard>
        <GlassCard style={styles.kpiCard} onPress={() => router.push("/subjects")}>
          <BookOpen size={16} color={colors.emeraldBright} />
          <Text style={styles.kpiVal}>{subjects.length}</Text>
          <Text style={styles.kpiLabel}>Subjects</Text>
        </GlassCard>
      </View>

      {/* Next Exam Countdown Strip */}
      {nextExam ? (
        <GlassCard
          variant="sub"
          onPress={() => router.push("/exams")}
          style={styles.examBanner}
        >
          <View style={styles.examLeft}>
            <Text style={styles.examOverline}>NEXT EXAM</Text>
            <Text style={styles.examTitle} numberOfLines={1}>
              {nextExam.title}
            </Text>
            <Text style={styles.examMeta}>
              {formatShortDate(nextExam.examDate)}
              {nextExam.startTime ? ` · ${formatTime12h(nextExam.startTime)}` : ""} ·{" "}
              {nextExam.readinessPercent}% ready
            </Text>
          </View>
          <View style={styles.examDaysBadge}>
            <Text style={styles.examDaysNum}>
              {Math.max(
                0,
                getDaysDifferenceFromKeys(nextExam.examDate, analytics.todayKey),
              )}
            </Text>
            <Text style={styles.examDaysLabel}>days</Text>
          </View>
        </GlassCard>
      ) : null}

      {/* Focus Feed Tabs: Priority Tasks / Today's Classes */}
      <View style={styles.section}>
        <SectionHeader
          title="Today's Focus"
          actionLabel={feedTab === "tasks" ? "All Tasks" : "Timetable"}
          onAction={() =>
            router.push(feedTab === "tasks" ? "/(tabs)/tasks" : "/(tabs)/timetable")
          }
        />
        <View style={styles.chipRow}>
          <Chip
            label="Priority Tasks"
            selected={feedTab === "tasks"}
            badgeCount={analytics.priorityTasks.length}
            onPress={() => setFeedTab("tasks")}
          />
          <Chip
            label="Today's Classes"
            selected={feedTab === "classes"}
            badgeCount={analytics.todayClasses.length}
            onPress={() => setFeedTab("classes")}
          />
        </View>

        {feedTab === "tasks" ? (
          analytics.priorityTasks.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={24} color={colors.emeraldBright} />}
              title="All caught up!"
              description="No pending tasks for today. Generate a Smart Plan or add a new goal."
              actionLabel="Open Smart Plan"
              onAction={() => router.push("/smart-plan")}
            />
          ) : (
            <View style={styles.listGap}>
              {analytics.priorityTasks.slice(0, 4).map((task) => {
                const sub = task.subjectId ? subjectById.get(task.subjectId) : null;
                const done = isTaskCompletedOnDate(task, analytics.todayKey);
                return (
                  <GlassCard key={task.id} variant="sub" style={styles.taskRow}>
                    <Pressable
                      onPress={async () => {
                        const res = await toggleTaskOptimistic(
                          task,
                          done ? "pending" : "completed",
                        );
                        if (!res.success && res.error) {
                          showToast(res.error, "error");
                        }
                      }}
                      hitSlop={10}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: done }}
                    >
                      {done ? (
                        <CheckCircle2 size={22} color={colors.emeraldBright} />
                      ) : (
                        <Circle size={22} color={colors.textSubtle} />
                      )}
                    </Pressable>
                    <View style={styles.flex1}>
                      <Text
                        numberOfLines={1}
                        style={[styles.rowTitle, done && styles.rowDone]}
                      >
                        {task.title}
                      </Text>
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {sub ? sub.name : "General"}
                        {task.repeatDays?.length
                          ? " · Routine"
                          : task.dueDate
                            ? ` · Due ${formatShortDate(task.dueDate)}`
                            : ""}
                      </Text>
                    </View>
                    <Badge
                      label={task.priority}
                      variant={
                        task.priority === "high"
                          ? "rose"
                          : task.priority === "low"
                            ? "emerald"
                            : "amber"
                      }
                    />
                  </GlassCard>
                );
              })}
            </View>
          )
        ) : analytics.todayClasses.length === 0 ? (
          <EmptyState
            icon={<CalendarClock size={24} color={colors.cyan} />}
            title="No classes today"
            description="Enjoy a clear self-study day or add periods in your Timetable."
            actionLabel="Open Schedule"
            onAction={() => router.push("/(tabs)/timetable")}
          />
        ) : (
          <View style={styles.listGap}>
            {analytics.todayClasses.map((slot) => {
              const sub = subjectById.get(slot.subjectId);
              const pal = SUBJECT_PALETTES[sub?.color ?? "violet"];
              return (
                <GlassCard key={slot.id} variant="sub" style={styles.taskRow}>
                  <View style={[styles.colorStripe, { backgroundColor: pal.hex }]} />
                  <View style={styles.flex1}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {sub?.name ?? "Class"}
                    </Text>
                    <Text style={styles.rowMeta} numberOfLines={1}>
                      {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                      {slot.room ? ` · ${slot.room}` : ""}
                    </Text>
                  </View>
                  {slot.instituteBatchId ? (
                    <Badge label="Coaching" variant="cyan" />
                  ) : null}
                </GlassCard>
              );
            })}
          </View>
        )}
      </View>

      {/* Weekly Study Activity Bar Chart */}
      <View style={styles.section}>
        <SectionHeader
          title="Weekly Study Rhythm"
          actionLabel="Analytics"
          onAction={() => router.push("/analytics")}
        />
        <GlassCard>
          <WeeklyBarChart
            data={analytics.currentWeekDays}
            dailyGoalHours={analytics.dailyGoalHours}
            todayKey={analytics.todayKey}
          />
        </GlassCard>
      </View>

      {/* Subject Distribution Donut */}
      <View style={styles.section}>
        <SectionHeader title="This Week's Subject Mix" />
        <GlassCard>
          <SubjectDonutChart
            slices={donutSlices}
            centerValue={formatDurationCompact(analytics.focusedWeekMinutes)}
            centerLabel="logged"
          />
        </GlassCard>
      </View>

      {/* 90-Day Consistency Heatmap */}
      <View style={styles.section}>
        <SectionHeader
          title={`90-Day Consistency (${analytics.activeDaysLast90} active days)`}
        />
        <GlassCard>
          <ConsistencyHeatmap90 days={analytics.last90Days} />
        </GlassCard>
      </View>

      {/* Quick Study Vault Banner */}
      <GlassCard
        onPress={() => router.push("/vault")}
        style={styles.vaultBanner}
      >
        <View style={styles.flex1}>
          <Text style={styles.vaultTitle}>Study Vault Flashcards</Text>
          <Text style={styles.rowMeta}>
            Save formulas, mistakes & revise with 3D recall flip cards.
          </Text>
        </View>
        <ChevronRight size={20} color={colors.textMuted} />
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.sm },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 15, fontWeight: "800" },
  headerText: { flex: 1 },
  greeting: { fontSize: 12, color: colors.textMuted, fontWeight: "500" },
  userName: { fontSize: 20, fontWeight: "800", color: colors.textPrimary, letterSpacing: -0.4 },
  headerActions: { flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  notifDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.cyan,
    borderWidth: 1.5,
    borderColor: colors.canvas,
  },
  heroCard: { gap: spacing.md },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  heroInfo: { flex: 1, gap: 6 },
  streakRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  heroTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: -0.6,
    fontVariant: ["tabular-nums"],
  },
  heroSub: { fontSize: 12, color: colors.textSecondary },
  heroActions: { flexDirection: "row", gap: 10 },
  flex1: { flex: 1 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: { width: "48.4%", gap: 6, padding: 14 },
  kpiVal: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  kpiLabel: { fontSize: 11, fontWeight: "600", color: colors.textMuted },
  examBanner: { flexDirection: "row", alignItems: "center", gap: 12 },
  examLeft: { flex: 1, gap: 2 },
  examOverline: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.amberBright,
    letterSpacing: 1,
  },
  examTitle: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  examMeta: { fontSize: 12, color: colors.textMuted },
  examDaysBadge: {
    minWidth: 58,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    alignItems: "center",
  },
  examDaysNum: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.amberBright,
    fontVariant: ["tabular-nums"],
  },
  examDaysLabel: { fontSize: 10, fontWeight: "700", color: colors.amberBright },
  section: { gap: 10 },
  chipRow: { flexDirection: "row", gap: 8 },
  listGap: { gap: 8 },
  taskRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 13 },
  colorStripe: { width: 4, height: 34, borderRadius: 2 },
  rowTitle: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  rowDone: { textDecorationLine: "line-through", color: colors.textSubtle },
  rowMeta: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  vaultBanner: { flexDirection: "row", alignItems: "center", gap: 12 },
  vaultTitle: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
});
