import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import {
  Building2,
  Copy,
  KeyRound,
  Link2,
  RefreshCw,
  Settings,
  ShieldCheck,
  Unlink,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  ConfirmDialog,
  GlassDivider,
  GlassInput,
  GlassSurface,
  PremiumIconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionHeader,
  SyncBadge,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { disconnectInstitute, rotateStudentSyncKey } from "@/lib/api";
import { getInitials } from "@/lib/date-utils";
import type { ConnectedInstituteSummary } from "@/types";
import { enterSection, haptic } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function ProfileScreen() {
  const { user, profile, refreshProfile } = useAuth();
  const { isReducedMotion } = useMotion();
  const { analytics, refreshWorkspace } = useWorkspace();
  const { showToast } = useToast();

  const [inviteCode, setInviteCode] = useState("");
  const [rotating, setRotating] = useState(false);
  const [disconnectTarget, setDisconnectTarget] =
    useState<ConnectedInstituteSummary | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const avatarPalette = SUBJECT_PALETTES[profile?.avatarColor ?? "violet"];

  const handleCopyKey = async () => {
    if (!profile?.studentSyncKey) return;
    await Clipboard.setStringAsync(profile.studentSyncKey);
    haptic.success();
    showToast("Sync Key copied", "success");
  };

  const handleRotate = async () => {
    if (!user) return;
    setRotating(true);
    try {
      const res = await rotateStudentSyncKey(user.id);
      if (!res.success) {
        showToast(res.error ?? "Unable to rotate Sync Key.", "error");
        return;
      }
      await refreshProfile();
      showToast("Generated a fresh Student Sync Key", "success");
    } finally {
      setRotating(false);
    }
  };

  const handleOpenJoin = () => {
    const clean = inviteCode.trim().toUpperCase();
    if (clean.length < 4) {
      showToast("Enter your coaching institute's invite code.", "error");
      return;
    }
    router.push({ pathname: "/join/[code]", params: { code: clean } });
  };

  const handleDisconnect = async () => {
    if (!user || !disconnectTarget) return;
    setDisconnecting(true);
    try {
      const res = await disconnectInstitute(
        user.id,
        disconnectTarget.id,
        disconnectTarget.instituteId,
      );
      if (!res.success) {
        showToast(res.error ?? "Failed to disconnect.", "error");
        return;
      }
      setDisconnectTarget(null);
      await Promise.all([refreshProfile(), refreshWorkspace({ silent: true })]);
      showToast("Disconnected from coaching institute", "info");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <Screen
      scroll
      provideBlurTarget
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="IDENTITY"
          title="Profile & Sync"
          subtitle="Coaching Sync Key & connected institutes"
          rightSlot={
            <PremiumIconButton
              icon={<Settings size={18} color={colors.textPrimary} />}
              onPress={() => router.push("/settings")}
              accessibilityLabel="Open settings"
              size={40}
              variant="obsidian"
            />
          }
        />
      }
    >
      {/* Editorial Profile Hero */}
      <Animated.View entering={enterSection(0, isReducedMotion)}>
        <GlassSurface
          material="aurora"
          borderRadius={radius.xxl}
          blurIntensity={16}
          contentStyle={styles.heroInner}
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
          <Text style={styles.name}>{profile?.fullName || "Student"}</Text>
          <Text style={styles.email}>{profile?.email}</Text>
          <View style={styles.metaBadges}>
            {profile?.className ? <Badge label={profile.className} variant="violet" /> : null}
            {profile?.streamOrBoard ? <Badge label={profile.streamOrBoard} variant="cyan" /> : null}
            {profile?.academicYear ? <Badge label={profile.academicYear} variant="neutral" /> : null}
          </View>
          {profile?.schoolName ? <Text style={styles.school}>{profile.schoolName}</Text> : null}
          {profile?.bio ? <Text style={styles.bio}>“{profile.bio}”</Text> : null}

          <GlassDivider fadeEdges style={styles.heroDivider} />

          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{analytics.studyStreakDays}d</Text>
              <Text style={styles.statLabel}>Streak</Text>
            </View>
            <View style={styles.statDiv} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{analytics.totalSessionsCount}</Text>
              <Text style={styles.statLabel}>Sessions</Text>
            </View>
            <View style={styles.statDiv} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>
                {profile?.connectedInstitutes.length ?? 0}
              </Text>
              <Text style={styles.statLabel}>Institutes</Text>
            </View>
          </View>
        </GlassSurface>
      </Animated.View>

      {/* Connected Coaching Sync Key Card */}
      <Animated.View entering={enterSection(1, isReducedMotion)} style={styles.section}>
        <SectionHeader overline="COACHING SYNC" title="Student Sync Key" />
        <GlassSurface
          material="crystal"
          borderRadius={radius.xl}
          blurIntensity={0}
          contentStyle={styles.keyInner}
        >
          <View style={styles.keyTop}>
            <KeyRound size={17} color={colors.cyan} />
            <Text style={styles.keyDesc}>
              Share with your teacher to receive live timetable, homework & test alerts.
            </Text>
          </View>

          <Pressable
            onPress={handleCopyKey}
            disabled={!profile?.studentSyncKey}
            style={({ pressed }) => [
              styles.keyPill,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={styles.keyValue}>
              {profile?.studentSyncKey || "Not assigned yet"}
            </Text>
            {profile?.studentSyncKey ? <Copy size={15} color={colors.cyan} /> : null}
          </Pressable>

          <View style={styles.privacyRow}>
            <ShieldCheck size={13} color={colors.emeraldBright} />
            <Text style={styles.privacyTxt}>
              Your private Vault cards, notes, and email stay hidden from institutes.
            </Text>
          </View>

          <View style={styles.keyActions}>
            <PrimaryButton
              title="Copy Key"
              pill
              size="sm"
              icon={<Copy size={14} color="#FFFFFF" />}
              onPress={handleCopyKey}
              disabled={!profile?.studentSyncKey}
              style={styles.flex1}
            />
            <SecondaryButton
              title="Rotate Key"
              pill
              size="sm"
              loading={rotating}
              icon={<RefreshCw size={14} color={colors.textSecondary} />}
              onPress={handleRotate}
              style={styles.flex1}
            />
          </View>
        </GlassSurface>
      </Animated.View>

      {/* Join Institute via Code */}
      <View style={styles.section}>
        <SectionHeader overline="ENROLL" title="Join via Invite Code" />
        <GlassSurface
          material="obsidian"
          borderRadius={radius.xl}
          blurIntensity={0}
          contentStyle={styles.joinInner}
        >
          <GlassInput
            label="Coaching Invite Code"
            placeholder="INST-XXXXXX"
            value={inviteCode}
            onChangeText={setInviteCode}
            autoCapitalize="characters"
            leftIcon={<Link2 size={16} color={colors.violetBright} />}
          />
          <SecondaryButton
            title="Preview & Join Institute"
            pill
            onPress={handleOpenJoin}
            fullWidth
          />
        </GlassSurface>
      </View>

      {/* Connected Institutes */}
      <View style={styles.section}>
        <SectionHeader
          overline="ACTIVE LINKS"
          title={`Connected Institutes (${profile?.connectedInstitutes.length ?? 0})`}
        />
        {(profile?.connectedInstitutes ?? []).length === 0 ? (
          <Text style={styles.emptyText}>
            No coaching institutes linked yet. Share your Sync Key above or enter an invite code.
          </Text>
        ) : (
          <View style={styles.instList}>
            {profile!.connectedInstitutes.map((inst, idx) => (
              <View key={inst.id}>
                <View style={styles.instRow}>
                  <View style={styles.instIcon}>
                    <Building2 size={18} color={colors.cyan} />
                  </View>
                  <View style={styles.flex1}>
                    <View style={styles.instTitleRow}>
                      <Text style={styles.instName}>{inst.instituteName}</Text>
                      <SyncBadge compact label="Live" />
                    </View>
                    <Text style={styles.instMeta}>
                      {[inst.city, inst.rollNo ? `Roll #${inst.rollNo}` : null]
                        .filter(Boolean)
                        .join(" · ") || "Active coaching connection"}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setDisconnectTarget(inst)}
                    hitSlop={10}
                    accessibilityLabel={`Disconnect ${inst.instituteName}`}
                  >
                    <Unlink size={17} color={colors.roseBright} />
                  </Pressable>
                </View>
                {idx < profile!.connectedInstitutes.length - 1 ? (
                  <GlassDivider inset={52} />
                ) : null}
              </View>
            ))}
          </View>
        )}
      </View>

      <SecondaryButton
        title="Open Full Settings"
        pill
        size="lg"
        icon={<Settings size={16} color={colors.textPrimary} />}
        onPress={() => router.push("/settings")}
        fullWidth
      />

      <ConfirmDialog
        visible={Boolean(disconnectTarget)}
        title="Disconnect institute?"
        description={`Disconnecting from "${disconnectTarget?.instituteName ?? ""}" removes synced coaching timetable slots. Your personal study data stays safe.`}
        confirmLabel="Disconnect"
        loading={disconnecting}
        onConfirm={handleDisconnect}
        onCancel={() => setDisconnectTarget(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  section: { gap: 10 },
  heroInner: { alignItems: "center", gap: 7, padding: spacing.xl },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  avatarText: { fontFamily: FONT_FAMILY.bold, fontSize: 24 },
  name: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 22,
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  email: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
  },
  metaBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
    marginTop: 4,
  },
  school: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  bio: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
    textAlign: "center",
    paddingHorizontal: 12,
  },
  heroDivider: { marginVertical: 10 },
  statsRow: { flexDirection: "row", alignItems: "center", width: "100%" },
  statCol: { flex: 1, alignItems: "center", gap: 2 },
  statVal: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 19,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  statLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    color: colors.textMuted,
  },
  statDiv: { width: StyleSheet.hairlineWidth, height: 26, backgroundColor: colors.divider },
  keyInner: { padding: spacing.lg, gap: 12 },
  keyTop: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  keyDesc: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
  },
  keyPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    borderRadius: radius.md,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  keyValue: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 19,
    color: colors.cyan,
    letterSpacing: 1.8,
    fontVariant: ["tabular-nums"],
  },
  privacyRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  privacyTxt: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textSubtle,
    lineHeight: 16,
  },
  keyActions: { flexDirection: "row", gap: 10 },
  joinInner: { padding: spacing.lg, gap: 12 },
  flex1: { flex: 1 },
  instList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  instRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
  instIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.cyanSofter,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    alignItems: "center",
    justifyContent: "center",
  },
  instTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  instName: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  instMeta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 1,
  },
  emptyText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
});
