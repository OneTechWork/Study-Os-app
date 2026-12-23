import React, { useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  Bell,
  Check,
  Database,
  Download,
  ExternalLink,
  LogOut,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  User,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  Button,
  Chip,
  ConfirmDialog,
  GlassCard,
  Input,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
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
import {
  colors,
  radius,
  spacing,
  SUBJECT_COLORS,
  SUBJECT_PALETTES,
  type SubjectColor,
} from "@/theme/tokens";

type SectionKey = "identity" | "focus" | "alerts" | "security" | "data";

const SECTIONS: Array<{ key: SectionKey; label: string; icon: typeof User }> = [
  { key: "identity", label: "Profile", icon: User },
  { key: "focus", label: "Study & Focus", icon: Sliders },
  { key: "alerts", label: "Alerts", icon: Bell },
  { key: "security", label: "Security", icon: Shield },
  { key: "data", label: "Data", icon: Database },
];

export default function SettingsScreen() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { timeZone, refreshWorkspace, resyncSmartReminders } = useWorkspace();
  const { showToast } = useToast();

  // Single mounted section state (fixes web audit duplicate DOM/ID bug!)
  const [section, setSection] = useState<SectionKey>("identity");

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
      showToast("Profile updated!", "success");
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
      showToast("Study defaults saved!", "success");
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
      showToast("Schedule & alert preferences saved!", "success");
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
    // Client-side match validation (fixing web audit gap!)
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
      showToast("Password updated successfully!", "success");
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
        showToast("Cleared completed personal tasks.", "info");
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
        showToast("All focus session logs cleared.", "info");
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
    <Screen scroll keyboardAware contentContainerStyle={styles.content}>
      <AppHeader
        title="Settings"
        subtitle="Personalize StudyOS Android"
      />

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
        <GlassCard style={styles.card}>
          <Input label="Full Name" value={fullName} onChangeText={setFullName} />
          <Input label="Class / Grade / Semester" value={className} onChangeText={setClassName} />
          <Input label="School / College" value={schoolName} onChangeText={setSchoolName} />
          <Input label="Stream / Board / Target Exam" value={streamOrBoard} onChangeText={setStreamOrBoard} />
          <Input label="Academic Year" value={academicYear} onChangeText={setAcademicYear} />
          <Input label="Bio / Study Motto" value={bio} onChangeText={setBio} multiline />
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Avatar Accent</Text>
            <View style={styles.colorRow}>
              {SUBJECT_COLORS.map((key) => {
                const p = SUBJECT_PALETTES[key];
                const active = avatarColor === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setAvatarColor(key)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: p.hex },
                      active && styles.colorDotActive,
                    ]}
                  >
                    {active ? <Check size={14} color="#fff" /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Button
            title="Save Profile"
            loading={savingId}
            onPress={handleSaveIdentity}
            fullWidth
          />
        </GlassCard>
      ) : null}

      {section === "focus" ? (
        <GlassCard style={styles.card}>
          <Input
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
                <Chip
                  key={m}
                  label={`${m}m`}
                  selected={focusMins === m}
                  onPress={() => setFocusMins(m)}
                />
              ))}
            </View>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Default Break Duration</Text>
            <View style={styles.wrapRow}>
              {BREAK_DURATION_OPTIONS.map((m) => (
                <Chip
                  key={m}
                  label={`${m}m`}
                  selected={breakMins === m}
                  onPress={() => setBreakMins(m)}
                />
              ))}
            </View>
          </View>
          <View style={styles.switchRow}>
            <View style={styles.flex1}>
              <Text style={styles.switchTitle}>Strict Lockdown Default</Text>
              <Text style={styles.switchSub}>Block back press & count app switches.</Text>
            </View>
            <Switch
              value={strictDefault}
              onValueChange={setStrictDefault}
              trackColor={{ false: "#1E293B", true: colors.violet }}
              thumbColor="#fff"
            />
          </View>
          <View style={styles.switchRow}>
            <View style={styles.flex1}>
              <Text style={styles.switchTitle}>Completion Alarm Sound</Text>
              <Text style={styles.switchSub}>Play chime & vibrate at 00:00.</Text>
            </View>
            <Switch
              value={alarmDefault}
              onValueChange={setAlarmDefault}
              trackColor={{ false: "#1E293B", true: colors.cyanDark }}
              thumbColor="#fff"
            />
          </View>
          <Button
            title="Save Study Defaults"
            loading={savingFocus}
            onPress={handleSaveFocus}
            fullWidth
          />
        </GlassCard>
      ) : null}

      {section === "alerts" ? (
        <GlassCard style={styles.card}>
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
          <Button
            title="Save Alert Settings"
            loading={savingAlerts}
            onPress={handleSaveAlerts}
            fullWidth
          />
          <Button
            title="Resync Phone Reminders Now"
            variant="secondary"
            loading={resyncing}
            icon={<RefreshCw size={15} color={colors.cyan} />}
            onPress={async () => {
              setResyncing(true);
              try {
                const count = await resyncSmartReminders();
                showToast(`Synced ${count} phone reminder${count === 1 ? "" : "s"}.`, "success");
              } finally {
                setResyncing(false);
              }
            }}
            fullWidth
          />
        </GlassCard>
      ) : null}

      {section === "security" ? (
        <View style={styles.stack}>
          <GlassCard style={styles.card}>
            <View style={styles.emailHeader}>
              <View style={styles.flex1}>
                <Text style={styles.label}>Active Account Email</Text>
                <Text style={styles.emailValue}>{profile?.email}</Text>
              </View>
              {/* Truthful email verification badge (fixes hardcoded web badge bug!) */}
              <Badge
                label={emailVerified ? "Verified" : "Unverified"}
                variant={emailVerified ? "emerald" : "amber"}
              />
            </View>
            <Input
              label="Change Email Address"
              placeholder="new-email@student.com"
              value={newEmail}
              onChangeText={setNewEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <Button
              title="Request Email Change"
              variant="secondary"
              loading={savingEmail}
              onPress={handleEmailChange}
              fullWidth
            />
          </GlassCard>

          <GlassCard style={styles.card}>
            <Text style={styles.sectionTitle}>Update Password</Text>
            <Input
              label="New Password"
              placeholder="Minimum 8 characters"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoCapitalize="none"
            />
            <Input
              label="Confirm New Password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
            />
            <Button
              title="Update Password"
              loading={savingPass}
              onPress={handlePasswordChange}
              fullWidth
            />
          </GlassCard>
        </View>
      ) : null}

      {section === "data" ? (
        <View style={styles.stack}>
          <GlassCard style={styles.card}>
            <Text style={styles.sectionTitle}>Backup & Session</Text>
            <Button
              title="Export Full JSON Backup"
              variant="secondary"
              loading={exporting}
              icon={<Download size={16} color={colors.cyan} />}
              onPress={handleExportBackup}
              fullWidth
            />
            <Button
              title="Sign Out"
              variant="outline"
              icon={<LogOut size={16} color={colors.violetBright} />}
              onPress={() => setConfirmSignOut(true)}
              fullWidth
            />
          </GlassCard>

          <GlassCard variant="danger" style={styles.card}>
            <Text style={[styles.sectionTitle, { color: colors.roseBright }]}>
              Danger Zone
            </Text>
            <Button
              title="Clear Completed Personal Tasks"
              variant="secondary"
              icon={<Trash2 size={15} color={colors.roseBright} />}
              onPress={() => setConfirmClearTasks(true)}
              fullWidth
            />
            <Button
              title="Reset All Focus Logs"
              variant="secondary"
              icon={<Trash2 size={15} color={colors.roseBright} />}
              onPress={() => setConfirmResetLogs(true)}
              fullWidth
            />
            <Button
              title="Clear Local Study Vault"
              variant="secondary"
              onPress={async () => {
                if (user) await clearVaultItems(user.id);
                showToast("Local Study Vault cleared.", "info");
              }}
              fullWidth
            />
            <View style={styles.deleteNote}>
              <Text style={styles.deleteNoteText}>
                Permanent authentication account deletion requires server admin
                verification and is performed safely from the StudyOS web
                Settings page.
              </Text>
              <Button
                title="Open Web Account Settings"
                size="sm"
                variant="danger"
                icon={<ExternalLink size={14} color="#fff" />}
                onPress={() =>
                  Linking.openURL(`${STUDYOS_WEB_URL}/settings`).catch(() => undefined)
                }
              />
            </View>
          </GlassCard>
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
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  tabsScroll: { gap: 8, paddingVertical: 2 },
  stack: { gap: spacing.md },
  card: { gap: spacing.md },
  fieldGroup: { gap: 8 },
  label: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  colorRow: { flexDirection: "row", gap: 10 },
  colorDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  colorDotActive: { borderWidth: 2.5, borderColor: "#fff" },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  flex1: { flex: 1 },
  switchTitle: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  switchSub: { fontSize: 11, color: colors.textMuted },
  emailHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  emailValue: { fontSize: 14, fontWeight: "600", color: colors.textPrimary, marginTop: 2 },
  deleteNote: {
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: "rgba(0,0,0,0.22)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.25)",
  },
  deleteNoteText: { fontSize: 11, color: colors.textSecondary, lineHeight: 16 },
});
