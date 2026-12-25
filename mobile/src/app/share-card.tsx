import React, { useMemo, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { Flame, GraduationCap, Share2, Sparkles, TrendingUp } from "lucide-react-native";
import {
  AppHeader,
  PrimaryButton,
  ProgressBar,
  Screen,
  SegmentedRail,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { STUDYOS_WEB_URL } from "@/lib/constants";
import {
  formatDurationCompact,
  getDayAndMonthLabels,
  getDaysDifferenceFromKeys,
} from "@/lib/date-utils";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

type CardTemplate = "streak" | "weekly" | "exam";

function getStripColor(mins: number): string {
  if (mins <= 0) return "rgba(255,255,255,0.07)";
  if (mins < 45) return "rgba(139, 92, 246, 0.42)";
  if (mins < 120) return "#8B5CF6";
  if (mins < 240) return "#38BDF8";
  return "#67E8F9";
}

export default function ShareCardScreen() {
  const { profile } = useAuth();
  const { analytics } = useWorkspace();
  const { showToast } = useToast();
  const shotRef = useRef<ViewShotRef | null>(null);
  const [template, setTemplate] = useState<CardTemplate>("streak");
  const [sharing, setSharing] = useState(false);

  const last28 = useMemo(
    () => analytics.last90Days.slice(-28),
    [analytics.last90Days],
  );
  const topSubject = useMemo(() => {
    const sorted = [...analytics.subjectBreakdown].sort(
      (a, b) => b.completedMinutesThisWeek - a.completedMinutesThisWeek,
    );
    return sorted[0]?.completedMinutesThisWeek ? sorted[0].name : "General Study";
  }, [analytics.subjectBreakdown]);

  const nextExam = analytics.upcomingExams[0] ?? null;
  const examDays = nextExam
    ? Math.max(0, getDaysDifferenceFromKeys(nextExam.examDate, analytics.todayKey))
    : 0;
  const dateLabel = getDayAndMonthLabels(analytics.todayKey).fullDateLabel;

  const gradColors: readonly [string, string, string] =
    template === "weekly"
      ? ["#070C18", "#0E1D34", "#060B15"]
      : template === "exam"
        ? ["#0C0A18", "#1F1435", "#070A12"]
        : ["#070A14", "#121531", "#050912"];

  const handleShare = async () => {
    if (!shotRef.current) return;
    setSharing(true);
    try {
      const uri = await shotRef.current.capture();
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        showToast("Sharing is not available on this device.", "error");
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: "Share my StudyOS progress",
      });
    } catch {
      showToast("Unable to capture study card image.", "error");
    } finally {
      setSharing(false);
    }
  };

  return (
    <Screen
      scroll
      provideBlurTarget
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="PROOF OF WORK"
          title="Share Card"
          subtitle="Exportable dark aurora snapshot"
        />
      }
    >
      <SegmentedRail<CardTemplate>
        value={template}
        onChange={setTemplate}
        options={[
          { value: "streak", label: "Streak" },
          { value: "weekly", label: "Weekly" },
          { value: "exam", label: "Exam Ready" },
        ]}
      />

      <ViewShot ref={shotRef} options={{ format: "png", quality: 1 }}>
        <LinearGradient
          colors={gradColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[
              "rgba(255,255,255,0.04)",
              "rgba(255,255,255,0.28)",
              "rgba(255,255,255,0.04)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.topRim}
          />

          {/* Brand Header */}
          <View style={styles.cardHeader}>
            <View style={styles.brandRow}>
              <Image
                source={require("../../assets/studyos-icon-3d.webp")}
                style={styles.icon}
                resizeMode="contain"
              />
              <View>
                <Text style={styles.brandName}>StudyOS</Text>
                <Text style={styles.brandTag}>
                  {template === "weekly"
                    ? "WEEKLY FOCUS"
                    : template === "exam"
                      ? "EXAM COUNTDOWN"
                      : "DAILY STREAK"}
                </Text>
              </View>
            </View>
            <Text style={styles.dateText}>{dateLabel}</Text>
          </View>

          <View style={styles.identity}>
            <Text style={styles.studentName} numberOfLines={1}>
              {profile?.fullName || "Student"}
            </Text>
            <Text style={styles.studentMeta} numberOfLines={1}>
              {[profile?.className, profile?.streamOrBoard]
                .filter(Boolean)
                .join(" · ") || "Dedicated Learner"}
            </Text>
          </View>

          {template === "streak" ? (
            <LinearGradient
              colors={["rgba(139,92,246,0.24)", "rgba(103,232,249,0.12)"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.heroBanner}
            >
              <Flame size={28} color={colors.amberBright} />
              <View>
                <Text style={styles.heroBig}>
                  {analytics.studyStreakDays}-Day Streak
                </Text>
                <Text style={styles.heroSub}>
                  Best: {analytics.bestStreakDays}d · {analytics.activeDaysLast90}/90 active days
                </Text>
              </View>
            </LinearGradient>
          ) : template === "weekly" ? (
            <LinearGradient
              colors={["rgba(103,232,249,0.20)", "rgba(139,92,246,0.14)"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.heroBanner}
            >
              <TrendingUp size={28} color={colors.cyan} />
              <View>
                <Text style={styles.heroBig}>
                  {formatDurationCompact(analytics.focusedWeekMinutes)}
                </Text>
                <Text style={styles.heroSub}>
                  Logged this week · Top: {topSubject}
                </Text>
              </View>
            </LinearGradient>
          ) : (
            <View style={styles.examBanner}>
              <View style={styles.examTop}>
                <GraduationCap size={22} color={colors.amberBright} />
                <Text style={styles.heroBig} numberOfLines={1}>
                  {nextExam ? nextExam.title : "Exam Prep Ready"}
                </Text>
              </View>
              <Text style={styles.heroSub}>
                {nextExam
                  ? `${examDays} days remaining · ${nextExam.readinessPercent}% ready`
                  : `${analytics.averageExamReadiness}% average exam readiness`}
              </Text>
              <ProgressBar
                progress={(nextExam ? nextExam.readinessPercent : analytics.averageExamReadiness) / 100}
                height={5}
              />
            </View>
          )}

          {/* 3 Tabular KPIs */}
          <View style={styles.kpis}>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiVal}>
                {formatDurationCompact(analytics.focusedTodayMinutes)}
              </Text>
              <Text style={styles.kpiLabel}>TODAY</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiVal}>
                {formatDurationCompact(analytics.focusedWeekMinutes)}
              </Text>
              <Text style={styles.kpiLabel}>WEEK</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiVal} numberOfLines={1}>
                {topSubject}
              </Text>
              <Text style={styles.kpiLabel}>TOP FOCUS</Text>
            </View>
          </View>

          {/* 28-day mini grid */}
          <View style={styles.stripSection}>
            <View style={styles.stripHeader}>
              <Sparkles size={11} color={colors.cyan} />
              <Text style={styles.stripTitle}>LAST 28 DAYS</Text>
            </View>
            <View style={styles.stripGrid}>
              {last28.map((d) => (
                <View
                  key={d.dateKey}
                  style={[
                    styles.stripCell,
                    { backgroundColor: getStripColor(d.minutes) },
                  ]}
                />
              ))}
            </View>
          </View>

          <Text style={styles.footerText}>
            {STUDYOS_WEB_URL.replace(/^https?:\/\//, "")} · StudyOS
          </Text>
        </LinearGradient>
      </ViewShot>

      <PrimaryButton
        title="Share as PNG Image"
        pill
        size="lg"
        loading={sharing}
        icon={<Share2 size={17} color="#FFFFFF" />}
        onPress={handleShare}
        fullWidth
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  card: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    padding: spacing.xl,
    gap: 18,
    overflow: "hidden",
    position: "relative",
  },
  topRim: {
    position: "absolute",
    top: 0,
    left: 28,
    right: 28,
    height: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { width: 34, height: 34 },
  brandName: {
    fontFamily: FONT_FAMILY.extraBold,
    fontSize: 16,
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  brandTag: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 9,
    color: colors.cyan,
    letterSpacing: 1.4,
  },
  dateText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  identity: { gap: 2 },
  studentName: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 26,
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  studentMeta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  heroBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.28)",
    padding: 15,
  },
  examBanner: {
    gap: 8,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.28)",
    backgroundColor: "rgba(245,158,11,0.08)",
    padding: 15,
  },
  examTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroBig: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 20,
    color: colors.textPrimary,
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  heroSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
  kpis: { flexDirection: "row", gap: 8 },
  kpiBox: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.045)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: radius.md,
    padding: 11,
    gap: 2,
  },
  kpiVal: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  kpiLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 9,
    color: colors.textMuted,
    letterSpacing: 0.9,
  },
  stripSection: { gap: 8 },
  stripHeader: { flexDirection: "row", alignItems: "center", gap: 5 },
  stripTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSecondary,
    letterSpacing: 1.1,
  },
  stripGrid: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  stripCell: { width: "12.5%", aspectRatio: 1, borderRadius: 5 },
  footerText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 10.5,
    color: colors.textSubtle,
    textAlign: "center",
    letterSpacing: 0.4,
  },
});
