import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import {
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
  UserCircle2,
} from "lucide-react-native";
import { Badge, GlassCard, Screen } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { getInitials } from "@/lib/date-utils";

interface HubItem {
  title: string;
  subtitle: string;
  route:
    | "/subjects"
    | "/exams"
    | "/analytics"
    | "/vault"
    | "/notifications"
    | "/profile"
    | "/settings"
    | "/smart-plan"
    | "/share-card";
  icon: typeof BookOpen;
  color: string;
  bg: string;
  badge?: string;
}

export default function HubScreen() {
  const { profile } = useAuth();
  const { subjects, analytics, unreadCount } = useWorkspace();
  const avatarPalette = SUBJECT_PALETTES[profile?.avatarColor ?? "violet"];

  const academicModules: HubItem[] = [
    {
      title: "Subjects",
      subtitle: `${subjects.length} tracked · weekly hour targets`,
      route: "/subjects",
      icon: BookOpen,
      color: colors.violetBright,
      bg: colors.violetSoft,
    },
    {
      title: "Exams & Syllabus",
      subtitle: `${analytics.upcomingExamsCount} upcoming · ${analytics.averageExamReadiness}% avg ready`,
      route: "/exams",
      icon: GraduationCap,
      color: colors.amberBright,
      bg: colors.amberSoft,
    },
    {
      title: "Deep Analytics",
      subtitle: `${analytics.studyStreakDays}d streak · 90-day insights`,
      route: "/analytics",
      icon: BarChart3,
      color: colors.cyan,
      bg: colors.cyanSoft,
    },
    {
      title: "Study Vault",
      subtitle: "Formulas, mistakes & 3D flashcards",
      route: "/vault",
      icon: Layers,
      color: colors.emeraldBright,
      bg: colors.emeraldSoft,
    },
  ];

  const toolsModules: HubItem[] = [
    {
      title: "Smart Study Plan",
      subtitle: "Auto-schedule your next study blocks",
      route: "/smart-plan",
      icon: Sparkles,
      color: colors.cyan,
      bg: colors.cyanSoft,
    },
    {
      title: "Share Study Card",
      subtitle: "Export your proof-of-work streak PNG",
      route: "/share-card",
      icon: Share2,
      color: colors.violetBright,
      bg: colors.violetSoft,
    },
    {
      title: "Notifications",
      subtitle:
        unreadCount > 0
          ? `${unreadCount} unread alert${unreadCount === 1 ? "" : "s"}`
          : "All caught up",
      route: "/notifications",
      icon: Bell,
      color: colors.roseBright,
      bg: colors.roseSoft,
      badge: unreadCount > 0 ? String(unreadCount) : undefined,
    },
  ];

  const accountModules: HubItem[] = [
    {
      title: "Profile & Coaching Sync",
      subtitle: profile?.studentSyncKey
        ? `Key: ${profile.studentSyncKey}`
        : "Sync key & institute links",
      route: "/profile",
      icon: Link2,
      color: colors.cyan,
      bg: colors.cyanSoft,
    },
    {
      title: "Settings",
      subtitle: "Goals, timer, alerts, security & data",
      route: "/settings",
      icon: Settings,
      color: colors.textSecondary,
      bg: "rgba(255,255,255,0.07)",
    },
  ];

  const renderGroup = (title: string, items: HubItem[]) => (
    <View style={styles.group}>
      <Text style={styles.groupLabel}>{title}</Text>
      <View style={styles.list}>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <GlassCard
              key={item.route}
              onPress={() => router.push(item.route)}
              style={styles.rowCard}
            >
              <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
                <Icon size={20} color={item.color} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              </View>
              {item.badge ? <Badge label={item.badge} variant="rose" /> : null}
              <ChevronRight size={18} color={colors.textSubtle} />
            </GlassCard>
          );
        })}
      </View>
    </View>
  );

  return (
    <Screen scroll bottomInsetSpace={112} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Study Hub</Text>
        <Text style={styles.subtitle}>All student tools & workspace modules</Text>
      </View>

      {/* Compact Student Profile Card */}
      <GlassCard
        variant="highlight"
        onPress={() => router.push("/profile")}
        style={styles.profileCard}
      >
        <View
          style={[
            styles.avatar,
            { backgroundColor: avatarPalette.soft, borderColor: avatarPalette.border },
          ]}
        >
          <Text style={[styles.avatarText, { color: avatarPalette.bright }]}>
            {getInitials(profile?.fullName || "SO")}
          </Text>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.profileName} numberOfLines={1}>
            {profile?.fullName || "Student"}
          </Text>
          <Text style={styles.profileMeta} numberOfLines={1}>
            {[profile?.className, profile?.streamOrBoard, profile?.academicYear]
              .filter(Boolean)
              .join(" · ") || profile?.email}
          </Text>
        </View>
        <UserCircle2 size={20} color={colors.violetBright} />
      </GlassCard>

      {renderGroup("ACADEMIC WORKSPACE", academicModules)}
      {renderGroup("SMART TOOLS", toolsModules)}
      {renderGroup("ACCOUNT & SYNC", accountModules)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.md },
  header: { gap: 2 },
  title: { fontSize: 28, fontWeight: "800", color: colors.textPrimary, letterSpacing: -0.6 },
  subtitle: { fontSize: 13, color: colors.textMuted },
  profileCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "800" },
  profileName: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  profileMeta: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  group: { gap: 8 },
  groupLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textSubtle,
    letterSpacing: 1,
    paddingLeft: 4,
  },
  list: { gap: 8 },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1, gap: 1 },
  rowTitle: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  rowSub: { fontSize: 12, color: colors.textMuted },
});
