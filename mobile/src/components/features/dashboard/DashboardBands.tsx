import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import type { StudyExam, SubjectBreakdownItem } from "@/types";
import {
  GlassCard,
  GlassDivider,
  ProgressBar,
  SectionHeader,
  SyncBadge,
} from "@/components/ui";
import {
  formatShortDate,
  formatTime12h,
  getDaysDifferenceFromKeys,
} from "@/lib/date-utils";
import { colors, radius, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export function UpcomingExamBand({
  exam,
  todayKey,
}: {
  exam: StudyExam;
  todayKey: string;
}) {
  const daysLeft = Math.max(0, getDaysDifferenceFromKeys(exam.examDate, todayKey));
  const urgent = daysLeft <= 3;

  return (
    <GlassCard
      material="obsidian"
      borderRadius={radius.xl}
      onPress={() => router.push("/exams")}
      style={styles.examCard}
    >
      <View style={styles.examRow}>
        <View style={styles.examLeft}>
          <View style={styles.examMetaTop}>
            <Text style={[styles.examOverline, urgent && styles.examOverlineUrgent]}>
              NEXT EXAM
            </Text>
            {exam.broadcastId ? <SyncBadge compact label="Test" /> : null}
          </View>
          <Text numberOfLines={1} style={styles.examTitle}>
            {exam.title}
          </Text>
          <Text style={styles.examDate}>
            {formatShortDate(exam.examDate)}
            {exam.startTime ? ` · ${formatTime12h(exam.startTime)}` : ""} ·{" "}
            {exam.readinessPercent}% ready
          </Text>
        </View>

        <View style={[styles.daysBox, urgent && styles.daysBoxUrgent]}>
          <Text style={[styles.daysNum, urgent && styles.daysNumUrgent]}>
            {daysLeft}
          </Text>
          <Text style={[styles.daysUnit, urgent && styles.daysNumUrgent]}>
            {daysLeft === 1 ? "day" : "days"}
          </Text>
        </View>
      </View>

      <ProgressBar
        progress={exam.readinessPercent / 100}
        height={3.5}
        color={urgent ? colors.roseBright : colors.amberBright}
      />
    </GlassCard>
  );
}

export function SubjectProgressBand({
  items,
}: {
  items: SubjectBreakdownItem[];
}) {
  if (items.length === 0) return null;
  const top = [...items]
    .sort((a, b) => b.completedHoursThisWeek - a.completedHoursThisWeek)
    .slice(0, 4);

  return (
    <View style={styles.section}>
      <SectionHeader
        overline="THIS WEEK"
        title="Subject Progress"
        actionLabel="Manage"
        onAction={() => router.push("/subjects")}
      />
      <View style={styles.subList}>
        {top.map((item, idx) => {
          const pal = SUBJECT_PALETTES[item.color];
          const ratio =
            item.targetHoursPerWeek > 0
              ? item.completedHoursThisWeek / item.targetHoursPerWeek
              : 0;
          return (
            <View key={item.id}>
              <View style={styles.subRow}>
                <View style={styles.subHead}>
                  <View style={[styles.subDot, { backgroundColor: pal.hex }]} />
                  <Text numberOfLines={1} style={styles.subName}>
                    {item.name}
                  </Text>
                  <Text style={styles.subHours}>
                    {item.completedHoursThisWeek.toFixed(1)}h / {item.targetHoursPerWeek}h
                  </Text>
                </View>
                <ProgressBar progress={ratio} height={4} color={pal.hex} />
              </View>
              {idx < top.length - 1 ? <GlassDivider inset={0} /> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function PerformanceInsightStrip({
  weeklyMinutesLabel,
  activeDays90,
  pendingTasksCount,
  overdueTasksCount,
}: {
  weeklyMinutesLabel: string;
  activeDays90: number;
  pendingTasksCount: number;
  overdueTasksCount: number;
}) {
  return (
    <GlassCard
      material="obsidian"
      borderRadius={radius.xl}
      onPress={() => router.push("/analytics")}
      style={styles.insightCard}
    >
      <View style={styles.insightStats}>
        <View style={styles.statCol}>
          <Text style={styles.statVal}>{weeklyMinutesLabel}</Text>
          <Text style={styles.statLbl}>This week</Text>
        </View>
        <View style={styles.vDivider} />
        <View style={styles.statCol}>
          <Text style={styles.statVal}>{activeDays90}d</Text>
          <Text style={styles.statLbl}>Active (90d)</Text>
        </View>
        <View style={styles.vDivider} />
        <View style={styles.statCol}>
          <Text
            style={[
              styles.statVal,
              overdueTasksCount > 0 && { color: colors.roseBright },
            ]}
          >
            {pendingTasksCount}
          </Text>
          <Text style={styles.statLbl}>
            {overdueTasksCount > 0 ? `${overdueTasksCount} overdue` : "Pending"}
          </Text>
        </View>
      </View>
      <View style={styles.insightLinkRow}>
        <Text style={styles.insightLink}>Explore full analytics & heatmap</Text>
        <ChevronRight size={15} color={colors.cyan} />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  examCard: {
    gap: 12,
    padding: 16,
  },
  examRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  examLeft: {
    flex: 1,
    gap: 3,
  },
  examMetaTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  examOverline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.amberBright,
    letterSpacing: 1.2,
  },
  examOverlineUrgent: {
    color: colors.roseBright,
  },
  examTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15.5,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  examDate: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  daysBox: {
    minWidth: 56,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.24)",
    alignItems: "center",
  },
  daysBoxUrgent: {
    backgroundColor: colors.roseSoft,
    borderColor: "rgba(244, 63, 94, 0.28)",
  },
  daysNum: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 20,
    lineHeight: 22,
    color: colors.amberBright,
    fontVariant: ["tabular-nums"],
  },
  daysNumUrgent: {
    color: colors.roseBright,
  },
  daysUnit: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 10,
    color: colors.amberBright,
  },
  section: {
    gap: 10,
  },
  subList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  subRow: {
    paddingVertical: 12,
    gap: 8,
  },
  subHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  subDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  subName: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  subHours: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  insightCard: {
    gap: 12,
    padding: 16,
  },
  insightStats: {
    flexDirection: "row",
    alignItems: "center",
  },
  statCol: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statVal: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 19,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.4,
  },
  statLbl: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    color: colors.textMuted,
  },
  vDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: colors.divider,
  },
  insightLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  insightLink: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.cyan,
  },
});
