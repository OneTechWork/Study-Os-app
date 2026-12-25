import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated, {
  FadeInLeft,
  FadeInRight,
  LinearTransition,
} from "react-native-reanimated";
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
  Chip,
  GlassDivider,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  ProgressBar,
  Screen,
  SecondaryButton,
  Toggle,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { updateProfileIdentity, updateStudyPreferences } from "@/lib/api";
import {
  BREAK_DURATION_OPTIONS,
  DEFAULT_ACADEMIC_YEAR,
  FOCUS_DURATION_OPTIONS,
} from "@/lib/constants";
import { requestNotificationPermission } from "@/lib/notifications";
import { haptic, motionEasing } from "@/theme/motion";
import {
  colors,
  radius,
  spacing,
  SUBJECT_COLORS,
  SUBJECT_PALETTES,
  type SubjectColor,
} from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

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
  const { isReducedMotion } = useMotion();

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [saving, setSaving] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);

  const [fullName, setFullName] = useState(profile?.fullName ?? "");
  const [className, setClassName] = useState(profile?.className ?? "");
  const [schoolName, setSchoolName] = useState(profile?.schoolName ?? "");
  const [streamOrBoard, setStreamOrBoard] = useState(profile?.streamOrBoard ?? "");
  const [avatarColor, setAvatarColor] = useState<SubjectColor>(
    profile?.avatarColor ?? "violet",
  );

  const [dailyGoal, setDailyGoal] = useState<number>(profile?.dailyGoalHours ?? 5);
  const [focusMins, setFocusMins] = useState<number>(
    profile?.defaultFocusMinutes ?? 25,
  );
  const [breakMins, setBreakMins] = useState<number>(
    profile?.defaultBreakMinutes ?? 5,
  );
  const [strictLockdown, setStrictLockdown] = useState<boolean>(
    profile?.strictLockdownDefault ?? true,
  );

  const goTo = (next: number) => {
    setDirection(next > step ? "forward" : "back");
    haptic.tick();
    setStep(next);
  };

  const handleSkip = async () => {
    await completeOnboarding();
    router.replace("/(tabs)");
  };

  const handleEnableNotifs = async () => {
    const granted = await requestNotificationPermission();
    setNotifEnabled(granted);
    showToast(
      granted
        ? "Study reminders & alarms enabled"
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
      showToast("Your StudyOS workspace is ready", "success");
      router.replace("/(tabs)");
    } finally {
      setSaving(false);
    }
  };

  const stepEntering = isReducedMotion
    ? undefined
    : (direction === "forward" ? FadeInRight : FadeInLeft)
        .duration(320)
        .easing(motionEasing.calm);

  return (
    <Screen
      scroll
      keyboardAware
      auroraIntensity="auth"
      provideBlurTarget
      contentContainerStyle={styles.content}
    >
      {/* Top animated progress bar + skip */}
      <View style={styles.topRow}>
        <View style={styles.progressTrack}>
          <ProgressBar progress={(step + 1) / 3} height={4} />
        </View>
        <Text style={styles.stepCount}>{step + 1} / 3</Text>
        <Pressable onPress={handleSkip} hitSlop={12}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      {step === 0 ? (
        <Animated.View key="step-0" entering={stepEntering} style={styles.stepWrap}>
          <View style={styles.heroHead}>
            <Text style={styles.overline}>WELCOME TO STUDYOS</Text>
            <Text style={styles.heading}>Built for deep{"\n"}student focus.</Text>
            <Text style={styles.sub}>
              A calm, distraction-free academic operating system designed natively for Android.
            </Text>
          </View>

          <View style={styles.highlightList}>
            {HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <View key={item.title}>
                  <View style={styles.highlightRow}>
                    <View style={[styles.highlightIcon, { backgroundColor: item.bg }]}>
                      <Icon size={21} color={item.color} />
                    </View>
                    <View style={styles.highlightText}>
                      <Text style={styles.highlightTitle}>{item.title}</Text>
                      <Text style={styles.highlightDesc}>{item.desc}</Text>
                    </View>
                  </View>
                  {idx < HIGHLIGHTS.length - 1 ? <GlassDivider fadeEdges /> : null}
                </View>
              );
            })}
          </View>

          <PrimaryButton
            title="Personalize Workspace"
            onPress={() => goTo(1)}
            size="lg"
            pill
            fullWidth
            rightIcon={<ArrowRight size={17} color="#FFFFFF" />}
          />
        </Animated.View>
      ) : null}

      {step === 1 ? (
        <Animated.View key="step-1" entering={stepEntering} style={styles.stepWrap}>
          <View style={styles.heroHead}>
            <Text style={styles.overline}>STEP 2 · IDENTITY</Text>
            <Text style={styles.heading}>Tell us about you</Text>
            <Text style={styles.sub}>
              Personalizes your greeting, analytics summary, and shareable study cards.
            </Text>
          </View>

          <GlassSurface
            material="frosted"
            borderRadius={radius.xl}
            blurIntensity={18}
            contentStyle={styles.formInner}
          >
            <GlassInput
              label="Full Name"
              placeholder="Your name"
              value={fullName}
              onChangeText={setFullName}
              leftIcon={<User size={17} color={colors.textSubtle} />}
            />
            <GlassInput
              label="Class / Grade / Semester"
              placeholder="Class 12 · Dropper · B.Tech Sem 3"
              value={className}
              onChangeText={setClassName}
              leftIcon={<GraduationCap size={17} color={colors.textSubtle} />}
            />
            <GlassInput
              label="School / College / Coaching (Optional)"
              placeholder="Delhi Public School"
              value={schoolName}
              onChangeText={setSchoolName}
            />
            <GlassInput
              label="Stream / Board / Target Exam (Optional)"
              placeholder="PCM · CBSE · JEE / NEET"
              value={streamOrBoard}
              onChangeText={setStreamOrBoard}
            />

            <View style={styles.pickerGroup}>
              <Text style={styles.pickerLabel}>Avatar Monogram Accent</Text>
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
                      accessibilityRole="button"
                      accessibilityLabel={`${p.label} accent`}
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
          </GlassSurface>

          <View style={styles.actionRow}>
            <SecondaryButton
              title="Back"
              pill
              size="lg"
              onPress={() => goTo(0)}
              style={styles.flex1}
            />
            <PrimaryButton
              title="Continue"
              pill
              size="lg"
              onPress={() => goTo(2)}
              style={styles.flex2}
              rightIcon={<ArrowRight size={17} color="#FFFFFF" />}
            />
          </View>
        </Animated.View>
      ) : null}

      {step === 2 ? (
        <Animated.View
          key="step-2"
          entering={stepEntering}
          layout={LinearTransition.duration(220)}
          style={styles.stepWrap}
        >
          <View style={styles.heroHead}>
            <Text style={styles.overline}>STEP 3 · RHYTHM</Text>
            <Text style={styles.heading}>Daily focus defaults</Text>
            <Text style={styles.sub}>
              Change any of these anytime inside Settings.
            </Text>
          </View>

          <GlassSurface
            material="frosted"
            borderRadius={radius.xl}
            blurIntensity={18}
            contentStyle={styles.formInner}
          >
            <View style={styles.pickerGroup}>
              <View style={styles.goalHeaderRow}>
                <Text style={styles.pickerLabel}>Daily Study Goal</Text>
                <Text style={styles.goalValue}>{dailyGoal}h / day</Text>
              </View>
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

            <GlassDivider fadeEdges />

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

            <GlassDivider fadeEdges />

            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <View style={styles.inlineIconTitle}>
                  <ShieldCheck size={16} color={colors.violetBright} />
                  <Text style={styles.switchTitle}>Strict Lockdown Default</Text>
                </View>
                <Text style={styles.switchDesc}>
                  Tracks app switches & requires a 3s hold to exit.
                </Text>
              </View>
              <Toggle
                value={strictLockdown}
                onValueChange={setStrictLockdown}
                accessibilityLabel="Strict lockdown default"
              />
            </View>

            <Pressable
              onPress={handleEnableNotifs}
              style={({ pressed }) => [
                styles.notifBtn,
                notifEnabled && styles.notifBtnActive,
                pressed && { opacity: 0.85 },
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
          </GlassSurface>

          <View style={styles.actionRow}>
            <SecondaryButton
              title="Back"
              pill
              size="lg"
              onPress={() => goTo(1)}
              style={styles.flex1}
            />
            <PrimaryButton
              title="Launch StudyOS"
              pill
              size="lg"
              onPress={handleFinish}
              loading={saving}
              style={styles.flex2}
              rightIcon={<Sparkles size={16} color="#FFFFFF" />}
            />
          </View>
        </Animated.View>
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
    alignItems: "center",
    gap: 12,
  },
  progressTrack: {
    flex: 1,
  },
  stepCount: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12,
    color: colors.textSubtle,
    fontVariant: ["tabular-nums"],
  },
  skipText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13,
    color: colors.textMuted,
  },
  stepWrap: {
    gap: spacing.xl,
  },
  heroHead: {
    gap: 8,
  },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10.5,
    color: colors.cyan,
    letterSpacing: 1.4,
  },
  heading: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 32,
    lineHeight: 38,
    color: colors.textPrimary,
    letterSpacing: -0.9,
  },
  sub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 21,
  },
  highlightList: {
    paddingVertical: 4,
  },
  highlightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: spacing.lg,
  },
  highlightIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  highlightText: {
    flex: 1,
    gap: 3,
  },
  highlightTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15.5,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  highlightDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
  },
  formInner: {
    gap: spacing.md + 2,
    padding: spacing.xl,
  },
  pickerGroup: {
    gap: 10,
  },
  goalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  goalValue: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    color: colors.cyan,
    fontVariant: ["tabular-nums"],
  },
  pickerLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  colorRow: {
    flexDirection: "row",
    gap: 12,
  },
  colorDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  switchDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  notifBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.cyanSofter,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    borderRadius: radius.md,
    padding: 13,
  },
  notifBtnActive: {
    backgroundColor: colors.emeraldSoft,
    borderColor: "rgba(16, 185, 129, 0.30)",
  },
  notifTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  notifDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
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
