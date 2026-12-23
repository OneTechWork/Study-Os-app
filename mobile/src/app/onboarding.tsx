import React, { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  Check,
  Flame,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react-native";
import {
  Badge,
  Button,
  Chip,
  GlassCard,
  Input,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { updateProfileIdentity, updateStudyPreferences } from "@/lib/api";
import {
  BREAK_DURATION_OPTIONS,
  DEFAULT_ACADEMIC_YEAR,
  FOCUS_DURATION_OPTIONS,
} from "@/lib/constants";
import { requestNotificationPermission } from "@/lib/notifications";
import {
  colors,
  radius,
  spacing,
  SUBJECT_COLORS,
  SUBJECT_PALETTES,
  type SubjectColor,
} from "@/theme/tokens";

const HIGHLIGHTS = [
  {
    icon: Flame,
    color: colors.violetBright,
    bg: colors.violetSoft,
    title: "Strict Lockdown Focus",
    desc: "Drift-free timers with wake lock, distraction strike tracking, crash recovery, and reliable phone alarms.",
  },
  {
    icon: CalendarClock,
    color: colors.cyan,
    bg: colors.cyanSoft,
    title: "Unified Academic OS",
    desc: "Weekly timetable, recurring routines, exam checklists, and live sync with your coaching institute.",
  },
  {
    icon: Sparkles,
    color: colors.emeraldBright,
    bg: colors.emeraldSoft,
    title: "Analytics & Study Vault",
    desc: "Track streaks, 90-day consistency heatmaps, and master formulas with 3D flip recall flashcards.",
  },
] as const;

export default function OnboardingScreen() {
  const { user, profile, refreshProfile, completeOnboarding } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);

  // Identity
  const [fullName, setFullName] = useState(profile?.fullName ?? "");
  const [className, setClassName] = useState(profile?.className ?? "");
  const [schoolName, setSchoolName] = useState(profile?.schoolName ?? "");
  const [streamOrBoard, setStreamOrBoard] = useState(
    profile?.streamOrBoard ?? "",
  );
  const [avatarColor, setAvatarColor] = useState<SubjectColor>(
    profile?.avatarColor ?? "violet",
  );

  // Preferences
  const [dailyGoal, setDailyGoal] = useState<number>(
    profile?.dailyGoalHours ?? 5,
  );
  const [focusMins, setFocusMins] = useState<number>(
    profile?.defaultFocusMinutes ?? 25,
  );
  const [breakMins, setBreakMins] = useState<number>(
    profile?.defaultBreakMinutes ?? 5,
  );
  const [strictLockdown, setStrictLockdown] = useState<boolean>(
    profile?.strictLockdownDefault ?? true,
  );

  const handleSkip = async () => {
    await completeOnboarding();
    router.replace("/(tabs)");
  };

  const handleEnableNotifs = async () => {
    const granted = await requestNotificationPermission();
    setNotifEnabled(granted);
    showToast(
      granted
        ? "Study reminders & alarms enabled!"
        : "You can enable reminders later in Settings.",
      granted ? "success" : "info",
    );
  };

  const handleFinish = async () => {
    if (!user) {
      await handleSkip();
      return;
    }
    setSaving(true);
    try {
      const safeName =
        fullName.trim().length >= 2
          ? fullName.trim()
          : profile?.fullName || "Student";

      const [idRes, prefRes] = await Promise.all([
        updateProfileIdentity(user.id, {
          fullName: safeName,
          className,
          schoolName,
          streamOrBoard,
          academicYear: profile?.academicYear || DEFAULT_ACADEMIC_YEAR,
          bio: profile?.bio || "",
          avatarColor,
        }),
        updateStudyPreferences(user.id, {
          dailyGoalHours: dailyGoal,
          defaultFocusMinutes: focusMins,
          defaultBreakMinutes: breakMins,
          strictLockdownDefault: strictLockdown,
          alarmSoundEnabled: true,
        }),
      ]);

      if (!idRes.success || !prefRes.success) {
        showToast(
          idRes.error || prefRes.error || "Some settings will sync later.",
          "info",
        );
      }

      await refreshProfile().catch(() => undefined);
      await completeOnboarding();
      showToast("Your StudyOS workspace is ready!", "success");
      router.replace("/(tabs)");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen scroll keyboardAware contentContainerStyle={styles.content}>
      {/* Progress bar & skip */}
      <View style={styles.topRow}>
        <View style={styles.progressWrap}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={[
                styles.progressDot,
                i <= step && styles.progressDotActive,
                i === step && styles.progressDotWide,
              ]}
            />
          ))}
        </View>
        <Pressable onPress={handleSkip} hitSlop={10}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      {step === 0 ? (
        <View style={styles.stepWrap}>
          <Badge label="WELCOME TO STUDYOS" variant="violet" />
          <Text style={styles.heading}>Study smarter on Android</Text>
          <Text style={styles.sub}>
            A distraction-free academic operating system built natively for
            serious students.
          </Text>

          <View style={styles.highlightList}>
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <GlassCard key={item.title} style={styles.highlightCard}>
                  <View
                    style={[styles.highlightIcon, { backgroundColor: item.bg }]}
                  >
                    <Icon size={22} color={item.color} />
                  </View>
                  <View style={styles.highlightText}>
                    <Text style={styles.highlightTitle}>{item.title}</Text>
                    <Text style={styles.highlightDesc}>{item.desc}</Text>
                  </View>
                </GlassCard>
              );
            })}
          </View>

          <Button
            title="Set Up My Profile"
            onPress={() => setStep(1)}
            size="lg"
            fullWidth
            rightIcon={<ArrowRight size={17} color={colors.textPrimary} />}
          />
        </View>
      ) : null}

      {step === 1 ? (
        <View style={styles.stepWrap}>
          <Badge label="STEP 2 OF 3" variant="cyan" />
          <Text style={styles.heading}>Tell us about you</Text>
          <Text style={styles.sub}>
            Personalizes your greeting, dashboard stats, and shareable study
            cards.
          </Text>

          <GlassCard style={styles.formCard}>
            <Input
              label="Full Name"
              placeholder="Your name"
              value={fullName}
              onChangeText={setFullName}
              leftIcon={<User size={17} color={colors.textMuted} />}
            />
            <Input
              label="Class / Grade / Semester"
              placeholder="Class 12 · Dropper · B.Tech Sem 3"
              value={className}
              onChangeText={setClassName}
              leftIcon={<GraduationCap size={17} color={colors.textMuted} />}
            />
            <Input
              label="School / College / Coaching (Optional)"
              placeholder="Delhi Public School"
              value={schoolName}
              onChangeText={setSchoolName}
            />
            <Input
              label="Stream / Board / Target Exam (Optional)"
              placeholder="PCM · CBSE · JEE / NEET"
              value={streamOrBoard}
              onChangeText={setStreamOrBoard}
            />

            <View style={styles.pickerGroup}>
              <Text style={styles.pickerLabel}>Accent Color</Text>
              <View style={styles.colorRow}>
                {SUBJECT_COLORS.map((key) => {
                  const p = SUBJECT_PALETTES[key];
                  const active = avatarColor === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setAvatarColor(key)}
                      accessibilityRole="button"
                      accessibilityLabel={`${p.label} accent`}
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
          </GlassCard>

          <View style={styles.actionRow}>
            <Button
              title="Back"
              variant="secondary"
              onPress={() => setStep(0)}
              style={styles.flex1}
            />
            <Button
              title="Continue"
              onPress={() => setStep(2)}
              style={styles.flex2}
              rightIcon={<ArrowRight size={17} color={colors.textPrimary} />}
            />
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.stepWrap}>
          <Badge label="STEP 3 OF 3" variant="emerald" />
          <Text style={styles.heading}>Daily focus defaults</Text>
          <Text style={styles.sub}>
            You can adjust any of these anytime inside Settings.
          </Text>

          <GlassCard style={styles.formCard}>
            <View style={styles.pickerGroup}>
              <Text style={styles.pickerLabel}>Daily Study Goal</Text>
              <View style={styles.chipWrap}>
                {[1, 2, 3, 4, 5, 6, 8, 10].map((hrs) => (
                  <Chip
                    key={hrs}
                    label={`${hrs}h`}
                    selected={dailyGoal === hrs}
                    onPress={() => setDailyGoal(hrs)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.pickerGroup}>
              <Text style={styles.pickerLabel}>Default Focus Block</Text>
              <View style={styles.chipWrap}>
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

            <View style={styles.pickerGroup}>
              <Text style={styles.pickerLabel}>Default Break</Text>
              <View style={styles.chipWrap}>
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
              <View style={styles.switchText}>
                <View style={styles.inlineIconTitle}>
                  <ShieldCheck size={16} color={colors.violetBright} />
                  <Text style={styles.switchTitle}>Strict Lockdown Default</Text>
                </View>
                <Text style={styles.switchDesc}>
                  Tracks app switches & requires a 3s hold to quit.
                </Text>
              </View>
              <Switch
                value={strictLockdown}
                onValueChange={setStrictLockdown}
                trackColor={{ false: "#1E293B", true: colors.violet }}
                thumbColor="#FFFFFF"
              />
            </View>

            <Pressable
              onPress={handleEnableNotifs}
              style={[
                styles.notifBtn,
                notifEnabled && styles.notifBtnActive,
              ]}
            >
              <Bell
                size={18}
                color={notifEnabled ? colors.emeraldBright : colors.cyan}
              />
              <View style={styles.flex1}>
                <Text style={styles.notifTitle}>
                  {notifEnabled
                    ? "Smart Reminders Enabled"
                    : "Enable Reminders & Focus Alarms"}
                </Text>
                <Text style={styles.notifDesc}>
                  Class alerts, exams, evening goals & timer alarms.
                </Text>
              </View>
              {notifEnabled ? (
                <Check size={18} color={colors.emeraldBright} />
              ) : null}
            </Pressable>
          </GlassCard>

          <View style={styles.actionRow}>
            <Button
              title="Back"
              variant="secondary"
              onPress={() => setStep(1)}
              style={styles.flex1}
            />
            <Button
              title="Launch StudyOS"
              onPress={handleFinish}
              loading={saving}
              style={styles.flex2}
              rightIcon={<Sparkles size={16} color={colors.textPrimary} />}
            />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.xl,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressWrap: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  progressDot: {
    width: 8,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  progressDotActive: {
    backgroundColor: colors.violetBright,
  },
  progressDotWide: {
    width: 26,
    backgroundColor: colors.cyan,
  },
  skipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textMuted,
  },
  stepWrap: {
    gap: spacing.lg,
  },
  heading: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  sub: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
    marginTop: -8,
  },
  highlightList: {
    gap: spacing.md,
  },
  highlightCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  highlightIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  highlightText: {
    flex: 1,
    gap: 3,
  },
  highlightTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  highlightDesc: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 18,
  },
  formCard: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  pickerGroup: {
    gap: 8,
  },
  pickerLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  colorRow: {
    flexDirection: "row",
    gap: 12,
  },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  colorDotActive: {
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  inlineIconTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  switchDesc: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },
  notifBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    borderRadius: radius.md,
    padding: 12,
  },
  notifBtnActive: {
    backgroundColor: colors.emeraldSoft,
    borderColor: "rgba(16, 185, 129, 0.36)",
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  notifDesc: {
    fontSize: 11,
    color: colors.textMuted,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  flex2: {
    flex: 2,
  },
});
