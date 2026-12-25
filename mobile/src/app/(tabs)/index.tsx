import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import { BookMarked, ChevronRight } from "lucide-react-native";
import {
  GlassCard,
  Screen,
  SkeletonHero,
  SkeletonRow,
} from "@/components/ui";
import { DashboardHeader } from "@/components/features/dashboard/DashboardHeader";
import { DailyFocusHero } from "@/components/features/dashboard/DailyFocusHero";
import { TodayScheduleStrip } from "@/components/features/dashboard/TodayScheduleStrip";
import { PriorityTaskRows } from "@/components/features/dashboard/PriorityTaskRows";
import {
  PerformanceInsightStrip,
  SubjectProgressBand,
  UpcomingExamBand,
} from "@/components/features/dashboard/DashboardBands";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  formatDurationCompact,
  getTimeGreeting,
  getZonedDateParts,
} from "@/lib/date-utils";
import { enterSection } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function DashboardScreen() {
  const { profile } = useAuth();
  const { isReducedMotion } = useMotion();
  const {
    loading,
    refreshing,
    error,
    refreshWorkspace,
    analytics,
    subjects,
    unreadCount,
    toggleTaskOptimistic,
  } = useWorkspace();
  const { showToast } = useToast();

  const localNowParts = getZonedDateParts(new Date(), analytics.timeZone);
  const greeting = getTimeGreeting(localNowParts.hour);
  const firstName = (profile?.fullName || "Student").split(/\s+/)[0];

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const nextExam = analytics.upcomingExams[0] ?? null;
  const linkedInstitute = profile?.connectedInstitutes[0] ?? null;

  return (
    <Screen
      scroll
      provideBlurTarget
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      bottomInsetSpace={spacing.dockClearance + 12}
      contentContainerStyle={styles.content}
    >
      <Animated.View entering={enterSection(0, isReducedMotion)}>
        <DashboardHeader
          greeting={greeting}
          firstName={firstName}
          fullName={profile?.fullName || "SO"}
          avatarColor={profile?.avatarColor ?? "violet"}
          unreadCount={unreadCount}
        />
      </Animated.View>

      {error ? (
        <GlassCard variant="danger" style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </GlassCard>
      ) : null}

      {loading ? (
        <View style={styles.skeletonWrap}>
          <SkeletonHero />
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : (
        <>
          <Animated.View entering={enterSection(1, isReducedMotion)}>
            <DailyFocusHero
              focusedTodayMinutes={analytics.focusedTodayMinutes}
              dailyGoalHours={analytics.dailyGoalHours}
              streakDays={analytics.studyStreakDays}
              isInstituteLinked={Boolean(linkedInstitute)}
              instituteName={linkedInstitute?.instituteName}
            />
          </Animated.View>

          <Animated.View entering={enterSection(2, isReducedMotion)}>
            <TodayScheduleStrip
              classes={analytics.todayClasses}
              subjectById={subjectById}
              timeZone={analytics.timeZone}
            />
          </Animated.View>

          <Animated.View entering={enterSection(3, isReducedMotion)}>
            <PriorityTaskRows
              tasks={analytics.priorityTasks}
              subjectById={subjectById}
              todayKey={analytics.todayKey}
              onToggle={async (task, nextDone) => {
                const res = await toggleTaskOptimistic(
                  task,
                  nextDone ? "completed" : "pending",
                );
                if (!res.success && res.error) {
                  showToast(res.error, "error");
                }
              }}
            />
          </Animated.View>

          {nextExam ? (
            <Animated.View entering={enterSection(4, isReducedMotion)}>
              <UpcomingExamBand exam={nextExam} todayKey={analytics.todayKey} />
            </Animated.View>
          ) : null}

          <Animated.View entering={enterSection(5, isReducedMotion)}>
            <SubjectProgressBand items={analytics.subjectBreakdown} />
          </Animated.View>

          <PerformanceInsightStrip
            weeklyMinutesLabel={formatDurationCompact(analytics.focusedWeekMinutes)}
            activeDays90={analytics.activeDaysLast90}
            pendingTasksCount={analytics.pendingTasksCount}
            overdueTasksCount={analytics.overdueTasksCount}
          />

          <GlassCard
            material="obsidian"
            borderRadius={radius.xl}
            onPress={() => router.push("/vault")}
            style={styles.vaultRow}
          >
            <View style={styles.vaultIcon}>
              <BookMarked size={18} color={colors.cyan} />
            </View>
            <View style={styles.vaultText}>
              <Text style={styles.vaultTitle}>Study Vault</Text>
              <Text style={styles.vaultDesc}>
                Revise formulas, concepts & mistakes with 3D flashcards.
              </Text>
            </View>
            <ChevronRight size={17} color={colors.textSubtle} />
          </GlassCard>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
    paddingTop: spacing.xs,
  },
  skeletonWrap: {
    gap: spacing.md,
  },
  errorCard: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  errorText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.roseBright,
  },
  vaultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
  },
  vaultIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.cyanSofter,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    alignItems: "center",
    justifyContent: "center",
  },
  vaultText: {
    flex: 1,
    gap: 2,
  },
  vaultTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14.5,
    color: colors.textPrimary,
  },
  vaultDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
});
