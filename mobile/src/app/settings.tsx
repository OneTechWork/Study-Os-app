import React, { useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  Check,
  Download,
  ExternalLink,
  LogOut,
  RefreshCw,
  Trash2,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  Button,
  Chip,
  ConfirmDialog,
  GlassDivider,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  ProgressBar,
  Screen,
  SecondaryButton,
  SegmentedRail,
  Toggle,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion, type MotionPreference } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  buildStudentBackupJson,
  clearCompletedPersonalTasks,
  resetAllFocusLogs,
  updateProfileIdentity,
  updateScheduleAlerts,
  updateStudentEmail,
  updateStudentPassword,
  updateStudyPreferences,
} from "@/lib/api";
import {
  BREAK_DURATION_OPTIONS,
  DEFAULT_ACADEMIC_YEAR,
  EXAM_ALERT_DAY_OPTIONS,
  FOCUS_DURATION_OPTIONS,
  PERIOD_DURATION_OPTIONS,
  STUDYOS_WEB_URL,
} from "@/lib/constants";
import { getDateKeyInTimeZone } from "@/lib/date-utils";
import { clearVaultItems } from "@/lib/vault-storage";
import { haptic } from "@/theme/motion";
import {
  colors,
  radius,
  spacing,
  SUBJECT_COLORS,
  SUBJECT_PALETTES,
  type SubjectColor,
} from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

type SectionKey = "identity" | "focus" | "alerts" | "security" | "data";

const SECTIONS: Array<{ key: SectionKey; label: string }> = [
  { key: "identity", label: "Profile" },
  { key: "focus", label: "Study & Motion" },
  { key: "alerts", label: "Alerts" },
  { key: "security", label: "Security" },
  { key: "data", label: "Data" },
];

export default function SettingsScreen() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { preference, setPreference, isReducedMotion } = useMotion();
  const { timeZone, refreshWorkspace, resyncSmartReminders } = useWorkspace();
  const { showToast } = useToast();

  const [section, setSection] = useState<SectionKey>("identity");
  const [motionPreviewPct, setMotionPreviewPct] = useState(0.72);

  // Profile Identity
  const [fullName, setFullName] = useState(profile?.fullName ?? "");
  const [className, setClassName] = useState(profile?.className ?? "");
  const [schoolName, setSchoolName] = useState(profile?.schoolName ?? "");
  const [streamOrBoard, setStreamOrBoard] = useState(profile?.streamOrBoard ?? "");
  const [academicYear, setAcademicYear] = useState(
    profile?.academicYear ?? DEFAULT_ACADEMIC_YEAR,
  );
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [avatarColor, setAvatarColor] = useState<SubjectColor>(
    profile?.avatarColor ?? "violet",
  );
  const [savingId, setSavingId] = useState(false);

  // Study & Focus Defaults (preserves 0.5h!)
  const [dailyGoalHours, setDailyGoalHours] = useState(
    String(profile?.dailyGoalHours ?? 5),
  );
  const [focusMins, setFocusMins] = useState(profile?.defaultFocusMinutes ?? 25);
  const [breakMins, setBreakMins] = useState(profile?.defaultBreakMinutes ?? 5);
  const [strictDefault, setStrictDefault] = useState(
    profile?.strictLockdownDefault ?? true,
  );
  const [alarmDefault, setAlarmDefault] = useState(
    profile?.alarmSoundEnabled ?? true,
  );
  const [savingFocus, setSavingFocus] = useState(false);

  // Schedule & Alerts
  const [examAlertDays, setExamAlertDays] = useState(profile?.examAlertDays ?? 7);
  const [periodMins, setPeriodMins] = useState(profile?.defaultPeriodMinutes ?? 60);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [resyncing, setResyncing] = useState(false);

  // Security
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  // Data
  const [exporting, setExporting] = useState(false);
  const [confirmClearTasks, setConfirmClearTasks] = useState(false);
  const [confirmResetLogs, setConfirmResetLogs] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [dangerBusy, setDangerBusy] = useState(false);

  const handleSaveIdentity = async () => {
    if (!user) return;
    setSavingId(true);
    try {
      const res = await updateProfileIdentity(user.id, {
        fullName,
        className,
        schoolName,
        streamOrBoard,
        academicYear,
        bio,
        avatarColor,
      });
      if (!res.success) {
        showToast(res.error ?? "Unable to save profile.", "error");
        return;
      }
      await refreshProfile();
      showToast("Profile updated", "success");
    } finally {
      setSavingId(false);
    }
  };

  const handleSaveFocus = async () => {
    if (!user) return;
    setSavingFocus(true);
    try {
      const res = await updateStudyPreferences(user.id, {
        dailyGoalHours: Number(dailyGoalHours),
        defaultFocusMinutes: focusMins,
        defaultBreakMinutes: breakMins,
        strictLockdownDefault: strictDefault,
        alarmSoundEnabled: alarmDefault,
      });
      if (!res.success) {
        showToast(res.error ?? "Unable to save preferences.", "error");
        return;
      }
      await refreshProfile();
      showToast("Study defaults saved", "success");
    } finally {
      setSavingFocus(false);
    }
  };

  const handleSaveAlerts = async () => {
    if (!user) return;
    setSavingAlerts(true);
    try {
      const res = await updateScheduleAlerts(user.id, {
        examAlertDays,
        defaultPeriodMinutes: periodMins,
      });
      if (!res.success) {
        showToast(res.error ?? "Unable to save alerts.", "error");
        return;
      }
      await refreshProfile();
      await resyncSmartReminders().catch(() => undefined);
      showToast("Alert preferences saved", "success");
    } finally {
      setSavingAlerts(false);
    }
  };

  const handleEmailChange = async () => {
    setSavingEmail(true);
    try {
      const res = await updateStudentEmail(newEmail);
      if (!res.success) {
        showToast(res.error ?? "Unable to update email.", "error");
        return;
      }
      setNewEmail("");
      showToast("Confirmation email sent to your new address.", "info");
    } finally {
      setSavingEmail(false);
    }
  };

  const handlePasswordChange = async () => {
    if (newPassword.length < 8) {
      showToast("Password must be at least 8 characters.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("New passwords do not match.", "error");
      return;
    }
    setSavingPass(true);
    try {
      const res = await updateStudentPassword(newPassword, confirmPassword);
      if (!res.success) {
        showToast(res.error ?? "Unable to update password.", "error");
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password updated", "success");
    } finally {
      setSavingPass(false);
    }
  };

  const handleExportBackup = async () => {
    if (!user) return;
    setExporting(true);
    try {
      const res = await buildStudentBackupJson(user.id);
      if (!res.success || !res.data) {
        showToast(res.error ?? "Backup failed.", "error");
        return;
      }
      const dateStr = getDateKeyInTimeZone(new Date(), timeZone);
      const file = new File(Paths.cache, `studyos-backup-${dateStr}.json`);
      file.write(res.data);
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        showToast("Sharing unavailable on this device.", "error");
        return;
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: "Export StudyOS Data Backup",
      });
    } catch {
      showToast("Unable to create JSON backup.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleClearTasks = async () => {
    if (!user) return;
    setDangerBusy(true);
    try {
      const res = await clearCompletedPersonalTasks(user.id);
      if (!res.success) showToast(res.error ?? "Failed to clear tasks.", "error");
      else {
        await refreshWorkspace({ silent: true });
        showToast("Cleared completed personal tasks", "info");
      }
      setConfirmClearTasks(false);
    } finally {
      setDangerBusy(false);
    }
  };

  const handleResetLogs = async () => {
    if (!user) return;
    setDangerBusy(true);
    try {
      const res = await resetAllFocusLogs(user.id);
      if (!res.success) showToast(res.error ?? "Failed to reset logs.", "error");
      else {
        await refreshWorkspace({ silent: true });
        showToast("All focus session logs cleared", "info");
      }
      setConfirmResetLogs(false);
    } finally {
      setDangerBusy(false);
    }
  };

  const handleSignOut = async () => {
    setDangerBusy(true);
    try {
      await signOut();
      setConfirmSignOut(false);
      router.replace("/(auth)/login");
    } finally {
      setDangerBusy(false);
    }
  };

  const emailVerified = Boolean(profile?.emailConfirmedAt);

  return (
    <Screen
      scroll
      keyboardAware
      provideBlurTarget
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="PREFERENCES"
          title="Settings"
          subtitle="StudyOS Midnight Aurora controls"
        />
      }
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsScroll}
      >
        {SECTIONS.map((s) => (
          <Chip
            key={s.key}
            label={s.label}
            selected={section === s.key}
            onPress={() => setSection(s.key)}
          />
        ))}
      </ScrollView>

      {section === "identity" ? (
        <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.card}>
          <GlassInput label="Full Name" value={fullName} onChangeText={setFullName} />
          <GlassInput label="Class / Grade / Semester" value={className} onChangeText={setClassName} />
          <GlassInput label="School / College" value={schoolName} onChangeText={setSchoolName} />
          <GlassInput label="Stream / Board / Target Exam" value={streamOrBoard} onChangeText={setStreamOrBoard} />
          <GlassInput label="Academic Year" value={academicYear} onChangeText={setAcademicYear} />
          <GlassInput label="Bio / Study Motto" value={bio} onChangeText={setBio} multiline />
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Avatar Accent</Text>
            <View style={styles.colorRow}>
              {SUBJECT_COLORS.map((key) => {
                const p = SUBJECT_PALETTES[key];
                const active = avatarColor === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      haptic.tick();
                      setAvatarColor(key);
                    }}
                    style={[
                      styles.colorDot,
                      { backgroundColor: p.hex },
                      active && styles.colorDotActive,
                    ]}
                  >
                    {active ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
          <PrimaryButton title="Save Profile" pill loading={savingId} onPress={handleSaveIdentity} fullWidth />
        </GlassSurface>
      ) : null}

      {section === "focus" ? (
        <View style={styles.stack}>
          {/* Motion & Reduced-Motion Live Preview */}
          <GlassSurface material="crystal" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.card}>
            <Text style={styles.sectionTitle}>Motion & Accessibility</Text>
            <SegmentedRail<MotionPreference>
              value={preference}
              onChange={(next) => {
                setPreference(next).catch(() => undefined);
                setMotionPreviewPct((p) => (p > 0.5 ? 0.28 : 0.88));
              }}
              options={[
                { value: "system", label: "System" },
                { value: "full", label: "Full" },
                { value: "reduced", label: "Reduced" },
              ]}
            />
            <Pressable
              onPress={() => setMotionPreviewPct((p) => (p > 0.5 ? 0.24 : 0.92))}
              style={styles.previewStrip}
            >
              <Text style={styles.previewLabel}>
                {isReducedMotion ? "Reduced motion active — instant fades" : "Fluid motion active — tap to preview"}
              </Text>
              <ProgressBar progress={motionPreviewPct} height={4.5} />
            </Pressable>
          </GlassSurface>

          <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.card}>
            <GlassInput
              label="Daily Study Goal (0.5 – 16 hours)"
              value={dailyGoalHours}
              onChangeText={setDailyGoalHours}
              keyboardType="decimal-pad"
              hint="Supports half-hour precision like 0.5h, 2.5h, or 5h."
            />
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Default Focus Duration</Text>
              <View style={styles.wrapRow}>
                {FOCUS_DURATION_OPTIONS.map((m) => (
                  <Chip key={m} label={`${m}m`} selected={focusMins === m} onPress={() => setFocusMins(m)} />
                ))}
              </View>
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Default Break Duration</Text>
              <View style={styles.wrapRow}>
                {BREAK_DURATION_OPTIONS.map((m) => (
                  <Chip key={m} label={`${m}m`} selected={breakMins === m} onPress={() => setBreakMins(m)} />
                ))}
              </View>
            </View>

            <GlassDivider fadeEdges />

            <View style={styles.switchRow}>
              <View style={styles.flex1}>
                <Text style={styles.switchTitle}>Strict Lockdown Default</Text>
                <Text style={styles.switchSub}>Block back press & count app switches.</Text>
              </View>
              <Toggle value={strictDefault} onValueChange={setStrictDefault} />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.flex1}>
                <Text style={styles.switchTitle}>Completion Alarm Sound</Text>
                <Text style={styles.switchSub}>Play chime & vibrate at 00:00.</Text>
              </View>
              <Toggle
                value={alarmDefault}
                onValueChange={setAlarmDefault}
                accentColor={colors.cyanDark}
              />
            </View>

            <PrimaryButton title="Save Study Defaults" pill loading={savingFocus} onPress={handleSaveFocus} fullWidth />
          </GlassSurface>
        </View>
      ) : null}

      {section === "alerts" ? (
        <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.card}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Exam Alert Lead Time</Text>
            <View style={styles.wrapRow}>
              {EXAM_ALERT_DAY_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={examAlertDays === opt.value}
                  onPress={() => setExamAlertDays(opt.value)}
                />
              ))}
            </View>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Default Timetable Period Length</Text>
            <View style={styles.wrapRow}>
              {PERIOD_DURATION_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={periodMins === opt.value}
                  onPress={() => setPeriodMins(opt.value)}
                />
              ))}
            </View>
          </View>
          <PrimaryButton title="Save Alert Settings" pill loading={savingAlerts} onPress={handleSaveAlerts} fullWidth />
          <SecondaryButton
            title="Resync Phone Reminders Now"
            pill
            loading={resyncing}
            icon={<RefreshCw size={15} color={colors.cyan} />}
            onPress={async () => {
              setResyncing(true);
              try {
                const count = await resyncSmartReminders();
                showToast(`Synced ${count} phone reminder${count === 1 ? "" : "s"}`, "success");
              } finally {
                setResyncing(false);
              }
            }}
            fullWidth
          />
        </GlassSurface>
      ) : null}

      {section === "security" ? (
        <View style={styles.stack}>
          <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.card}>
            <View style={styles.emailHeader}>
              <View style={styles.flex1}>
                <Text style={styles.label}>Active Account Email</Text>
                <Text style={styles.emailValue}>{profile?.email}</Text>
              </View>
              <Badge
                label={emailVerified ? "Verified" : "Unverified"}
                variant={emailVerified ? "emerald" : "amber"}
              />
            </View>
            <GlassInput
              label="Change Email Address"
              placeholder="new-email@student.com"
              value={newEmail}
              onChangeText={setNewEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <SecondaryButton
              title="Request Email Change"
              pill
              loading={savingEmail}
              onPress={handleEmailChange}
              fullWidth
            />
          </GlassSurface>

          <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.card}>
            <Text style={styles.sectionTitle}>Update Password</Text>
            <GlassInput
              label="New Password"
              placeholder="Minimum 8 characters"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoCapitalize="none"
            />
            <GlassInput
              label="Confirm New Password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
            />
            <PrimaryButton title="Update Password" pill loading={savingPass} onPress={handlePasswordChange} fullWidth />
          </GlassSurface>
        </View>
      ) : null}

      {section === "data" ? (
        <View style={styles.stack}>
          <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.card}>
            <Text style={styles.sectionTitle}>Backup & Session</Text>
            <SecondaryButton
              title="Export Full JSON Backup"
              pill
              loading={exporting}
              icon={<Download size={15} color={colors.cyan} />}
              onPress={handleExportBackup}
              fullWidth
            />
            <Button
              title="Sign Out"
              pill
              variant="outline"
              icon={<LogOut size={15} color={colors.violetSoftText} />}
              onPress={() => setConfirmSignOut(true)}
              fullWidth
            />
          </GlassSurface>

          <GlassSurface material="danger" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.card}>
            <Text style={[styles.sectionTitle, { color: colors.roseBright }]}>
              Danger Zone
            </Text>
            <SecondaryButton
              title="Clear Completed Personal Tasks"
              pill
              icon={<Trash2 size={14} color={colors.roseBright} />}
              onPress={() => setConfirmClearTasks(true)}
              fullWidth
            />
            <SecondaryButton
              title="Reset All Focus Logs"
              pill
              icon={<Trash2 size={14} color={colors.roseBright} />}
              onPress={() => setConfirmResetLogs(true)}
              fullWidth
            />
            <SecondaryButton
              title="Clear Local Study Vault"
              pill
              onPress={async () => {
                if (user) await clearVaultItems(user.id);
                showToast("Local Study Vault cleared", "info");
              }}
              fullWidth
            />
            <View style={styles.deleteNote}>
              <Text style={styles.deleteNoteText}>
                Permanent account deletion requires server admin verification and is handled safely on the StudyOS web Settings page.
              </Text>
              <Button
                title="Open Web Settings"
                pill
                size="sm"
                variant="danger"
                icon={<ExternalLink size={14} color="#FFFFFF" />}
                onPress={() =>
                  Linking.openURL(`${STUDYOS_WEB_URL}/settings`).catch(() => undefined)
                }
              />
            </View>
          </GlassSurface>
        </View>
      ) : null}

      <ConfirmDialog
        visible={confirmClearTasks}
        title="Clear completed tasks?"
        description="Deletes completed personal tasks only. Recurring routines and coaching tasks stay safe."
        confirmLabel="Clear"
        loading={dangerBusy}
        onConfirm={handleClearTasks}
        onCancel={() => setConfirmClearTasks(false)}
      />

      <ConfirmDialog
        visible={confirmResetLogs}
        title="Reset all focus logs?"
        description="Permanently deletes all logged study sessions and resets your streaks to zero."
        confirmLabel="Reset Logs"
        loading={dangerBusy}
        onConfirm={handleResetLogs}
        onCancel={() => setConfirmResetLogs(false)}
      />

      <ConfirmDialog
        visible={confirmSignOut}
        title="Sign out of StudyOS?"
        description="Scheduled local reminders on this device will be paused until you sign back in."
        confirmLabel="Sign Out"
        destructive={false}
        loading={dangerBusy}
        onConfirm={handleSignOut}
        onCancel={() => setConfirmSignOut(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  tabsScroll: { gap: 8, paddingVertical: 2 },
  stack: { gap: spacing.md },
  card: { padding: spacing.xl, gap: spacing.md + 2 },
  fieldGroup: { gap: 8 },
  label: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  sectionTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15.5,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  previewStrip: {
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 12,
    gap: 9,
  },
  previewLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  colorRow: { flexDirection: "row", gap: 10 },
  colorDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  colorDotActive: { borderWidth: 2.5, borderColor: "#FFFFFF" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  flex1: { flex: 1 },
  switchTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  switchSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textMuted,
  },
  emailHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  emailValue: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
    color: colors.textPrimary,
    marginTop: 2,
  },
  deleteNote: {
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: "rgba(0,0,0,0.24)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.24)",
  },
  deleteNoteText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
});
