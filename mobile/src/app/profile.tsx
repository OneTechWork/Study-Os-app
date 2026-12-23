import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import {
  Building2,
  Copy,
  KeyRound,
  Link2,
  RefreshCw,
  Settings,
  Unlink,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  Button,
  ConfirmDialog,
  GlassCard,
  Input,
  Screen,
  SectionHeader,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { disconnectInstitute, rotateStudentSyncKey } from "@/lib/api";
import { getInitials } from "@/lib/date-utils";
import type { ConnectedInstituteSummary } from "@/types";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

export default function ProfileScreen() {
  const { user, profile, refreshProfile } = useAuth();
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
    showToast("Sync Key copied!", "success");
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
      showToast("Generated a fresh Student Sync Key!", "success");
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
      showToast("Disconnected from coaching institute.", "info");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <AppHeader
        title="Profile & Sync"
        subtitle="Identity, Sync Key & coaching connections"
        rightSlot={
          <Pressable
            onPress={() => router.push("/settings")}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            style={styles.settingsBtn}
          >
            <Settings size={18} color={colors.textPrimary} />
          </Pressable>
        }
      />

      {/* Identity Hero */}
      <GlassCard variant="highlight" style={styles.heroCard}>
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
          {profile?.className ? (
            <Badge label={profile.className} variant="violet" />
          ) : null}
          {profile?.streamOrBoard ? (
            <Badge label={profile.streamOrBoard} variant="cyan" />
          ) : null}
          {profile?.academicYear ? (
            <Badge label={profile.academicYear} variant="neutral" />
          ) : null}
        </View>
        {profile?.schoolName ? (
          <Text style={styles.school}>{profile.schoolName}</Text>
        ) : null}
        {profile?.bio ? <Text style={styles.bio}>“{profile.bio}”</Text> : null}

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
      </GlassCard>

      {/* Student Sync Key Card */}
      <SectionHeader title="Student Sync Key" />
      <GlassCard style={styles.keyCard}>
        <View style={styles.keyHeader}>
          <KeyRound size={18} color={colors.cyan} />
          <Text style={styles.keyDesc}>
            Share this key with your coaching teacher to link your timetable,
            homework, and test syllabus automatically.
          </Text>
        </View>
        <View style={styles.keyBox}>
          <Text style={styles.keyValue}>
            {profile?.studentSyncKey || "Not assigned yet"}
          </Text>
        </View>
        <View style={styles.keyActions}>
          <Button
            title="Copy Key"
            size="sm"
            icon={<Copy size={14} color="#fff" />}
            onPress={handleCopyKey}
            disabled={!profile?.studentSyncKey}
            style={styles.flex1}
          />
          <Button
            title="Rotate"
            size="sm"
            variant="secondary"
            loading={rotating}
            icon={<RefreshCw size={14} color={colors.textSecondary} />}
            onPress={handleRotate}
            style={styles.flex1}
          />
        </View>
      </GlassCard>

      {/* Join Institute by Invite Code */}
      <SectionHeader title="Join via Invite Code" />
      <GlassCard style={styles.joinCard}>
        <Input
          label="Coaching Invite Code"
          placeholder="INST-XXXXXX"
          value={inviteCode}
          onChangeText={setInviteCode}
          autoCapitalize="characters"
          leftIcon={<Link2 size={16} color={colors.violetBright} />}
        />
        <Button
          title="Preview & Join Institute"
          variant="outline"
          onPress={handleOpenJoin}
          fullWidth
        />
      </GlassCard>

      {/* Connected Institutes */}
      <SectionHeader
        title={`Connected Institutes (${profile?.connectedInstitutes.length ?? 0})`}
      />
      {(profile?.connectedInstitutes ?? []).length === 0 ? (
        <GlassCard variant="sub">
          <Text style={styles.emptyText}>
            No coaching institutes linked yet. Share your SOS Sync Key or enter
            an invite code above.
          </Text>
        </GlassCard>
      ) : (
        <View style={styles.instList}>
          {profile!.connectedInstitutes.map((inst) => (
            <GlassCard key={inst.id} style={styles.instCard}>
              <View style={styles.instIcon}>
                <Building2 size={20} color={colors.cyan} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.instName}>{inst.instituteName}</Text>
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
            </GlassCard>
          ))}
        </View>
      )}

      <Button
        title="Open Full Settings"
        variant="secondary"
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
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard: { alignItems: "center", gap: 8, paddingVertical: spacing.xl },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  avatarText: { fontSize: 24, fontWeight: "800" },
  name: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  email: { fontSize: 12, color: colors.textMuted },
  metaBadges: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 2 },
  school: { fontSize: 12, color: colors.textSecondary },
  bio: { fontSize: 12, color: colors.textMuted, fontStyle: "italic", textAlign: "center", paddingHorizontal: 12 },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  statCol: { flex: 1, alignItems: "center", gap: 2 },
  statVal: { fontSize: 18, fontWeight: "800", color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  statLabel: { fontSize: 11, color: colors.textMuted, fontWeight: "600" },
  statDiv: { width: 1, height: 26, backgroundColor: colors.borderSubtle },
  keyCard: { gap: 12 },
  keyHeader: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  keyDesc: { flex: 1, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  keyBox: {
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  keyValue: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.cyan,
    letterSpacing: 2,
    fontVariant: ["tabular-nums"],
  },
  keyActions: { flexDirection: "row", gap: 10 },
  joinCard: { gap: 12 },
  flex1: { flex: 1 },
  instList: { gap: 8 },
  instCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  instIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.cyanSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  instName: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  instMeta: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  emptyText: { fontSize: 12, color: colors.textMuted, lineHeight: 18, textAlign: "center" },
});
