import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  ChevronRight,
  GraduationCap,
  Layers,
  Link2,
  Settings,
  Share2,
  Sparkles,
} from "lucide-react-native";
import {
  Badge,
  GlassCard,
  GlassDivider,
  Screen,
  SyncBadge,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { getInitials } from "@/lib/date-utils";
import { enterSection } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function HubScreen() {
  const { profile } = useAuth();
  const { isReducedMotion } = useMotion();
  const { subjects, analytics, unreadCount } = useWorkspace();
  const avatarPalette = SUBJECT_PALETTES[profile?.avatarColor ?? "violet"];
  const linkedInst = profile?.connectedInstitutes[0] ?? null;

  const bentoItems = [
    {
      title: "Subjects",
      metric: `${subjects.length}`,
      caption: "Weekly targets",
      route: "/subjects" as const,
      icon: BookOpen,
      accent: colors.violetBright,
      soft: colors.violetSofter,
    },
    {
      title: "Exams",
      metric: `${analytics.upcomingExamsCount}`,
      caption: `${analytics.averageExamReadiness}% ready`,
      route: "/exams" as const,
      icon: GraduationCap,
      accent: colors.amberBright,
      soft: colors.amberSoft,
    },
    {
      title: "Analytics",
      metric: `${analytics.studyStreakDays}d`,
      caption: "90-day insights",
      route: "/analytics" as const,
      icon: BarChart3,
      accent: colors.cyan,
      soft: colors.cyanSofter,
    },
    {
      title: "Study Vault",
      metric: "3D",
      caption: "Recall cards",
      route: "/vault" as const,
      icon: Layers,
      accent: colors.emeraldBright,
      soft: colors.emeraldSoft,
    },
  ];

  const listRows = [
    {
      title: "Share Study Card",
      subtitle: "Export your proof-of-work streak graphic",
      route: "/share-card" as const,
      icon: Share2,
      color: colors.violetBright,
    },
    {
      title: "Notifications",
      subtitle:
        unreadCount > 0
          ? `${unreadCount} unread alert${unreadCount === 1 ? "" : "s"}`
          : "All caught up",
      route: "/notifications" as const,
      icon: Bell,
      color: colors.roseBright,
      badge: unreadCount > 0 ? String(unreadCount) : undefined,
    },
    {
      title: "Profile & Coaching Sync",
      subtitle: profile?.studentSyncKey
        ? `Sync Key: ${profile.studentSyncKey}`
        : "Sync key & institute links",
      route: "/profile" as const,
      icon: Link2,
      color: colors.cyan,
    },
    {
      title: "Settings",
      subtitle: "Goals, focus, motion, alerts & data",
      route: "/settings" as const,
      icon: Settings,
      color: colors.textSecondary,
    },
  ];

  return (
    <Screen
      scroll
      provideBlurTarget
      bottomInsetSpace={spacing.dockClearance + 12}
      contentContainerStyle={styles.content}
    >
      <Animated.View entering={enterSection(0, isReducedMotion)} style={styles.header}>
        <Text style={styles.overline}>WORKSPACE</Text>
        <Text style={styles.title}>Study Hub</Text>
      </Animated.View>

      {/* Profile Hero Strip */}
      <Animated.View entering={enterSection(1, isReducedMotion)}>
        <GlassCard
          material="aurora"
          borderRadius={radius.xl}
          onPress={() => router.push("/profile")}
          style={styles.profileCard}
        >
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: avatarPalette.soft,
                borderColor: avatarPalette.border,
              },
            ]}
          >
            <Text style={[styles.avatarText, { color: avatarPalette.bright }]}>
              {getInitials(profile?.fullName || "SO")}
            </Text>
          </View>
          <View style={styles.flex1}>
            <Text style={styles.profileName} numberOfLines={1}>
              {profile?.fullName || "Student"}
            </Text>
            <Text style={styles.profileMeta} numberOfLines={1}>
              {[profile?.className, profile?.streamOrBoard, profile?.academicYear]
                .filter(Boolean)
                .join(" · ") || profile?.email}
            </Text>
          </View>
          {linkedInst ? (
            <SyncBadge compact label="Synced" />
          ) : (
            <ChevronRight size={18} color={colors.textSubtle} />
          )}
        </GlassCard>
      </Animated.View>

      {/* Wide Featured Bento Tile — Smart Plan */}
      <Animated.View entering={enterSection(2, isReducedMotion)}>
        <GlassCard
          material="crystal"
          borderRadius={radius.xl}
          onPress={() => router.push("/smart-plan")}
          style={styles.featuredCard}
        >
          <View style={styles.featuredIcon}>
            <Sparkles size={20} color={colors.cyan} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.featuredOverline}>INTELLIGENCE</Text>
            <Text style={styles.featuredTitle}>Smart Study Plan</Text>
            <Text style={styles.featuredSub}>
              Build a balanced session plan from exams, weak subjects & pending tasks.
            </Text>
          </View>
          <ArrowUpRight size={18} color={colors.cyan} />
        </GlassCard>
      </Animated.View>

      {/* 2x2 Asymmetric Bento Grid */}
      <Animated.View entering={enterSection(3, isReducedMotion)} style={styles.bentoGrid}>
        {bentoItems.map((item) => {
          const Icon = item.icon;
          return (
            <GlassCard
              key={item.route}
              material="obsidian"
              borderRadius={radius.xl}
              onPress={() => router.push(item.route)}
              style={styles.bentoTile}
            >
              <View style={styles.bentoTop}>
                <View style={[styles.bentoIcon, { backgroundColor: item.soft }]}>
                  <Icon size={18} color={item.accent} />
                </View>
                <Text style={[styles.bentoMetric, { color: item.accent }]}>
                  {item.metric}
                </Text>
              </View>
              <View style={styles.bentoBottom}>
                <Text style={styles.bentoTitle}>{item.title}</Text>
                <Text style={styles.bentoCaption}>{item.caption}</Text>
              </View>
            </GlassCard>
          );
        })}
      </Animated.View>

      {/* Open Hairline System Rows */}
      <Animated.View entering={enterSection(4, isReducedMotion)} style={styles.section}>
        <Text style={styles.groupLabel}>SYSTEM & PREFERENCES</Text>
        <View style={styles.list}>
          {listRows.map((row, idx) => {
            const Icon = row.icon;
            return (
              <View key={row.route}>
                <Pressable
                  onPress={() => router.push(row.route)}
                  style={({ pressed }) => [
                    styles.listRow,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Icon size={18} color={row.color} strokeWidth={1.9} />
                  <View style={styles.flex1}>
                    <Text style={styles.rowTitle}>{row.title}</Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {row.subtitle}
                    </Text>
                  </View>
                  {row.badge ? <Badge label={row.badge} variant="rose" /> : null}
                  <ChevronRight size={16} color={colors.textSubtle} />
                </Pressable>
                {idx < listRows.length - 1 ? <GlassDivider inset={30} /> : null}
              </View>
            );
          })}
        </View>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xs },
  header: { gap: 2 },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.cyan,
    letterSpacing: 1.3,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 28,
    lineHeight: 33,
    color: colors.textPrimary,
    letterSpacing: -0.7,
  },
  flex1: { flex: 1, gap: 2 },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: FONT_FAMILY.bold, fontSize: 16 },
  profileName: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 16,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  profileMeta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  featuredCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
  },
  featuredIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    alignItems: "center",
    justifyContent: "center",
  },
  featuredOverline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 9.5,
    color: colors.cyan,
    letterSpacing: 1.2,
  },
  featuredTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 16,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  featuredSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  bentoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  bentoTile: {
    width: "48.4%",
    padding: 16,
    gap: 18,
  },
  bentoTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  bentoIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  bentoMetric: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.5,
  },
  bentoBottom: { gap: 2 },
  bentoTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  bentoCaption: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  section: { gap: 8, marginTop: 2 },
  groupLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSubtle,
    letterSpacing: 1.25,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  rowTitle: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 14.5,
    color: colors.textPrimary,
  },
  rowSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
});
