import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Flame, Play, Sparkles } from "lucide-react-native";
import {
  AnimatedCounter,
  AnimatedRing,
  GlassSurface,
  PrimaryButton,
  SecondaryButton,
  SyncBadge,
} from "@/components/ui";
import { formatDurationCompact } from "@/lib/date-utils";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

interface DailyFocusHeroProps {
  focusedTodayMinutes: number;
  dailyGoalHours: number;
  streakDays: number;
  isInstituteLinked: boolean;
  instituteName?: string | null;
}

export function DailyFocusHero({
  focusedTodayMinutes,
  dailyGoalHours,
  streakDays,
  isInstituteLinked,
  instituteName,
}: DailyFocusHeroProps) {
  const goalMinutes = Math.max(1, Math.round(dailyGoalHours * 60));
  const progress = Math.min(1, Math.max(0, focusedTodayMinutes / goalMinutes));
  const rawPercent = Math.round((focusedTodayMinutes / goalMinutes) * 100);
  const remainingMinutes = Math.max(0, goalMinutes - focusedTodayMinutes);
  const goalMet = focusedTodayMinutes >= goalMinutes;

  return (
    <GlassSurface
      material="aurora"
      borderRadius={radius.xxl}
      blurIntensity={20}
      contentStyle={styles.inner}
    >
      {/* Top quiet status rail */}
      <View style={styles.topRail}>
        <View style={[styles.streakPill, streakDays > 0 && styles.streakPillActive]}>
          <Flame
            size={12}
            color={streakDays > 0 ? colors.amberBright : colors.textSubtle}
            strokeWidth={2.3}
          />
          <Text
            style={[
              styles.streakText,
              streakDays > 0 && styles.streakTextActive,
            ]}
          >
            {streakDays}d streak
          </Text>
        </View>
        {isInstituteLinked ? (
          <SyncBadge instituteName={instituteName} compact />
        ) : (
          <Text style={styles.overline}>DAILY FOCUS</Text>
        )}
      </View>

      {/* Asymmetric focal metrics + luminous gradient ring */}
      <View style={styles.mainRow}>
        <View style={styles.metricsCol}>
          <AnimatedCounter
            value={focusedTodayMinutes}
            formatter={(v) => formatDurationCompact(Math.round(v))}
            style={styles.displayNum}
          />
          <Text style={styles.goalLine}>
            of{" "}
            <Text style={styles.goalHighlight}>
              {formatDurationCompact(goalMinutes)}
            </Text>{" "}
            goal
          </Text>
          <View style={styles.remainingWrap}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: goalMet ? colors.emeraldBright : colors.cyan },
              ]}
            />
            <Text style={[styles.remainingText, goalMet && styles.goalMetText]}>
              {goalMet
                ? "Daily target complete"
                : `${formatDurationCompact(remainingMinutes)} remaining`}
            </Text>
          </View>
        </View>

        <AnimatedRing
          progress={progress}
          size={114}
          strokeWidth={10}
          startColor={colors.violet}
          endColor={goalMet ? colors.emeraldBright : colors.cyan}
        >
          <AnimatedCounter
            value={Math.min(999, rawPercent)}
            formatter={(v) => `${Math.round(v)}%`}
            style={styles.ringPercent}
            maxFontSizeMultiplier={1.1}
          />
          <Text style={styles.ringLabel}>today</Text>
        </AnimatedRing>
      </View>

      {/* Unified tactile action controls */}
      <View style={styles.actions}>
        <PrimaryButton
          title="Start Focus"
          pill
          size="md"
          onPress={() => router.push("/(tabs)/focus")}
          icon={<Play size={14} color="#FFFFFF" fill="#FFFFFF" />}
          style={styles.actionBtn}
        />
        <SecondaryButton
          title="Smart Plan"
          pill
          size="md"
          onPress={() => router.push("/smart-plan")}
          icon={<Sparkles size={15} color={colors.cyan} />}
          style={styles.actionBtn}
        />
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  inner: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
  topRail: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSubtle,
    letterSpacing: 1.25,
  },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.055)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  streakPillActive: {
    backgroundColor: colors.amberSoft,
    borderColor: "rgba(245, 158, 11, 0.28)",
  },
  streakText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11.5,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  streakTextActive: {
    color: colors.amberBright,
  },
  mainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  metricsCol: {
    flex: 1,
    gap: 4,
  },
  displayNum: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 34,
    lineHeight: 38,
    color: colors.textPrimary,
    letterSpacing: -1,
  },
  goalLine: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  goalHighlight: {
    fontFamily: FONT_FAMILY.semiBold,
    color: colors.textSecondary,
  },
  remainingWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  remainingText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  goalMetText: {
    color: colors.emeraldBright,
  },
  ringPercent: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 22,
    lineHeight: 26,
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  ringLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  actionBtn: {
    flex: 1,
  },
});
