import React, { useMemo, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { Flame, Share2, Sparkles } from "lucide-react-native";
import { AppHeader, Button, Screen } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { STUDYOS_WEB_URL } from "@/lib/constants";
import { formatDurationCompact, getDayAndMonthLabels } from "@/lib/date-utils";
import { colors, radius, spacing } from "@/theme/tokens";

function getStripColor(mins: number): string {
  if (mins <= 0) return "rgba(255,255,255,0.08)";
  if (mins < 45) return "rgba(139, 92, 246, 0.45)";
  if (mins < 120) return "#8B5CF6";
  if (mins < 240) return "#38BDF8";
  return "#22D3EE";
}

export default function ShareCardScreen() {
  const { profile } = useAuth();
  const { analytics } = useWorkspace();
  const { showToast } = useToast();
  const shotRef = useRef<ViewShotRef | null>(null);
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

  const dateLabel = getDayAndMonthLabels(analytics.todayKey).fullDateLabel;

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
    <Screen scroll contentContainerStyle={styles.content}>
      <AppHeader
        title="Share Study Card"
        subtitle="Branded proof-of-work progress snapshot"
      />

      <ViewShot ref={shotRef} options={{ format: "png", quality: 1 }}>
        <LinearGradient
          colors={["#0A1024", "#12183A", "#070C1D"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          <View style={styles.orbTop} />
          <View style={styles.orbBottom} />

          {/* Header */}
          <View style={styles.cardHeader}>
            <View style={styles.brandRow}>
              <Image
                source={require("../../assets/studyos-icon-3d.webp")}
                style={styles.icon}
                resizeMode="contain"
              />
              <View>
                <Text style={styles.brandName}>StudyOS</Text>
                <Text style={styles.brandTag}>PROOF OF WORK</Text>
              </View>
            </View>
            <Text style={styles.dateText}>{dateLabel}</Text>
          </View>

          {/* Student Identity */}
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

          {/* Streak Hero */}
          <LinearGradient
            colors={["rgba(139,92,246,0.28)", "rgba(34,211,238,0.16)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.streakBox}
          >
            <Flame size={28} color={colors.amberBright} />
            <View>
              <Text style={styles.streakNum}>
                {analytics.studyStreakDays}-Day Streak
              </Text>
              <Text style={styles.streakSub}>
                Best: {analytics.bestStreakDays} days · {analytics.activeDaysLast90}/90 active
              </Text>
            </View>
          </LinearGradient>

          {/* 3 KPIs */}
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
              <Text style={styles.kpiLabel}>THIS WEEK</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiVal} numberOfLines={1}>
                {topSubject}
              </Text>
              <Text style={styles.kpiLabel}>TOP FOCUS</Text>
            </View>
          </View>

          {/* 28-Day Strip */}
          <View style={styles.stripSection}>
            <View style={styles.stripHeader}>
              <Sparkles size={12} color={colors.cyan} />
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
            {STUDYOS_WEB_URL.replace(/^https?:\/\//, "")} · Built with One Tech Work
          </Text>
        </LinearGradient>
      </ViewShot>

      <Button
        title="Share as PNG Image"
        size="lg"
        loading={sharing}
        icon={<Share2 size={18} color="#fff" />}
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
    borderColor: colors.borderStrong,
    padding: spacing.xl,
    gap: 18,
    overflow: "hidden",
  },
  orbTop: {
    position: "absolute",
    top: -60,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(139, 92, 246, 0.24)",
  },
  orbBottom: {
    position: "absolute",
    bottom: -70,
    left: -50,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "rgba(34, 211, 238, 0.16)",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { width: 34, height: 34 },
  brandName: { fontSize: 16, fontWeight: "800", color: colors.textPrimary },
  brandTag: { fontSize: 9, fontWeight: "700", color: colors.cyan, letterSpacing: 1.4 },
  dateText: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  identity: { gap: 2 },
  studentName: { fontSize: 26, fontWeight: "800", color: colors.textPrimary, letterSpacing: -0.6 },
  studentMeta: { fontSize: 13, color: colors.textMuted },
  streakBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.35)",
    padding: 14,
  },
  streakNum: { fontSize: 20, fontWeight: "800", color: colors.textPrimary },
  streakSub: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  kpis: { flexDirection: "row", gap: 8 },
  kpiBox: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    borderRadius: radius.md,
    padding: 10,
    gap: 2,
  },
  kpiVal: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  kpiLabel: { fontSize: 9, fontWeight: "700", color: colors.textMuted, letterSpacing: 0.8 },
  stripSection: { gap: 8 },
  stripHeader: { flexDirection: "row", alignItems: "center", gap: 5 },
  stripTitle: { fontSize: 10, fontWeight: "700", color: colors.textSecondary, letterSpacing: 1 },
  stripGrid: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  stripCell: { width: "12.5%", aspectRatio: 1, borderRadius: 5 },
  footerText: { fontSize: 10, color: colors.textSubtle, textAlign: "center", letterSpacing: 0.4 },
});
