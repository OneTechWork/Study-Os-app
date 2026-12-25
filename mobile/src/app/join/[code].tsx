import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Animated, { ZoomIn } from "react-native-reanimated";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  MapPin,
  ShieldCheck,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SkeletonRow,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { joinInstituteByCode, previewInstituteByCode } from "@/lib/api";
import { formatRepeatDaysLabel, formatTime12h } from "@/lib/date-utils";
import type { InstitutePreview } from "@/types";
import { enterSection, haptic, motionEasing } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function JoinInstituteScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, refreshProfile } = useAuth();
  const { isReducedMotion } = useMotion();
  const { refreshWorkspace } = useWorkspace();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<InstitutePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [rollNo, setRollNo] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinedSuccess, setJoinedSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!session) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      const res = await previewInstituteByCode(String(code ?? ""));
      if (!active) return;
      if (!res.success || !res.data) {
        setError(res.error ?? "Invalid or expired invite code.");
      } else {
        setPreview(res.data);
        if (res.data.batches.length > 0) {
          setSelectedBatchId(res.data.batches[0].id);
        }
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [code, session]);

  const handleJoin = async () => {
    if (!preview) return;
    setJoining(true);
    try {
      const res = await joinInstituteByCode({
        code: preview.joinCode,
        batchId: selectedBatchId,
        rollNo,
      });
      if (!res.success) {
        showToast(res.error ?? "Could not join institute.", "error");
        return;
      }
      await Promise.all([refreshProfile(), refreshWorkspace({ silent: true })]);
      haptic.success();
      setJoinedSuccess(true);
    } finally {
      setJoining(false);
    }
  };

  return (
    <Screen
      scroll
      keyboardAware
      auroraIntensity="auth"
      provideBlurTarget
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="COACHING INVITE"
          title="Join Institute"
          subtitle={`Code: ${String(code ?? "").toUpperCase()}`}
        />
      }
    >
      {!session ? (
        <GlassSurface material="aurora" borderRadius={radius.xxl} blurIntensity={0} contentStyle={styles.centerCard}>
          <Building2 size={30} color={colors.violetBright} />
          <Text style={styles.title}>Sign in first</Text>
          <Text style={styles.body}>
            Sign in with your StudyOS student account to preview and accept this coaching invite.
          </Text>
          <PrimaryButton
            title="Sign In"
            pill
            onPress={() => router.replace("/(auth)/login")}
            fullWidth
          />
        </GlassSurface>
      ) : loading ? (
        <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.skelCard}>
          <SkeletonRow />
          <SkeletonRow />
        </GlassSurface>
      ) : joinedSuccess && preview ? (
        <GlassSurface material="emerald" borderRadius={radius.xxl} blurIntensity={0} contentStyle={styles.centerCard}>
          <Animated.View
            entering={isReducedMotion ? undefined : ZoomIn.duration(360).easing(motionEasing.calm)}
            style={styles.successOrb}
          >
            <CheckCircle2 size={32} color={colors.emeraldBright} />
          </Animated.View>
          <Text style={styles.title}>Connected to {preview.name}</Text>
          <Text style={styles.body}>
            Your coaching schedule, homework alerts, and test updates are now synced live.
          </Text>
          <PrimaryButton
            title="Open Timetable"
            pill
            size="lg"
            onPress={() => router.replace("/(tabs)/timetable")}
            fullWidth
          />
        </GlassSurface>
      ) : error || !preview ? (
        <GlassSurface material="danger" borderRadius={radius.xxl} blurIntensity={0} contentStyle={styles.centerCard}>
          <AlertCircle size={30} color={colors.roseBright} />
          <Text style={styles.title}>Invite Unavailable</Text>
          <Text style={styles.body}>{error ?? "Invite code not found."}</Text>
          <SecondaryButton
            title="Go Back"
            pill
            onPress={() => router.back()}
            fullWidth
          />
        </GlassSurface>
      ) : (
        <>
          <Animated.View entering={enterSection(0, isReducedMotion)}>
            <GlassSurface material="aurora" borderRadius={radius.xxl} blurIntensity={16} contentStyle={styles.instCard}>
              <View style={styles.iconOrb}>
                <Building2 size={26} color={colors.cyan} />
              </View>
              <Badge label={preview.coachingType.toUpperCase()} variant="cyan" />
              <Text style={styles.title}>{preview.name}</Text>
              {preview.city ? (
                <View style={styles.cityRow}>
                  <MapPin size={13} color={colors.textMuted} />
                  <Text style={styles.body}>{preview.city}</Text>
                </View>
              ) : null}
            </GlassSurface>
          </Animated.View>

          {preview.linkStatus === "active" ? (
            <GlassSurface material="emerald" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.centerCard}>
              <CheckCircle2 size={28} color={colors.emeraldBright} />
              <Text style={styles.title}>Already Connected</Text>
              <Text style={styles.body}>
                You are already enrolled at {preview.name}.
              </Text>
              <PrimaryButton
                title="View Timetable"
                pill
                onPress={() => router.replace("/(tabs)/timetable")}
                fullWidth
              />
            </GlassSurface>
          ) : preview.linkStatus === "removed" ? (
            <GlassSurface material="danger" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.centerCard}>
              <AlertCircle size={28} color={colors.roseBright} />
              <Text style={styles.title}>Access Removed</Text>
              <Text style={styles.body}>
                Ask your teacher to reconnect you using your Sync Key inside Profile.
              </Text>
            </GlassSurface>
          ) : (
            <Animated.View entering={enterSection(1, isReducedMotion)}>
              <GlassSurface material="obsidian" borderRadius={radius.xl} blurIntensity={0} contentStyle={styles.formCard}>
                {preview.batches.length > 0 ? (
                  <View style={styles.batchGroup}>
                    <Text style={styles.label}>Select Batch (Optional)</Text>
                    {preview.batches.map((b) => {
                      const active = selectedBatchId === b.id;
                      const pal = SUBJECT_PALETTES[b.color];
                      return (
                        <Pressable
                          key={b.id}
                          onPress={() => {
                            haptic.tick();
                            setSelectedBatchId(active ? null : b.id);
                          }}
                          style={[
                            styles.batchRow,
                            active && styles.batchRowActive,
                          ]}
                        >
                          <View style={[styles.dot, { backgroundColor: pal.hex }]} />
                          <View style={styles.flex1}>
                            <Text style={styles.batchName}>{b.name}</Text>
                            <Text style={styles.batchMeta}>
                              {b.subjectName} · {formatRepeatDaysLabel(b.repeatDays)} ·{" "}
                              {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
                            </Text>
                          </View>
                          {active ? <Check size={16} color={colors.cyan} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <GlassInput
                  label="Roll Number (Optional)"
                  placeholder="e.g. A-14"
                  value={rollNo}
                  onChangeText={setRollNo}
                />

                <View style={styles.privacyNote}>
                  <ShieldCheck size={15} color={colors.emeraldBright} />
                  <Text style={styles.privacyTxt}>
                    Syncs batch schedule, homework & test syllabus. Personal tasks, notes, and Study Vault remain 100% private.
                  </Text>
                </View>

                <PrimaryButton
                  title={`Join ${preview.name}`}
                  pill
                  onPress={handleJoin}
                  loading={joining}
                  size="lg"
                  fullWidth
                />
              </GlassSurface>
            </Animated.View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  skelCard: { padding: spacing.lg, gap: 6 },
  centerCard: { alignItems: "center", gap: 12, padding: spacing.xxl },
  successOrb: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.34)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  instCard: { alignItems: "center", gap: 9, padding: spacing.xl },
  iconOrb: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 21,
    color: colors.textPrimary,
    textAlign: "center",
    letterSpacing: -0.4,
  },
  body: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  cityRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  formCard: { padding: spacing.xl, gap: spacing.md + 2 },
  batchGroup: { gap: 8 },
  label: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  batchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 13,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  batchRowActive: {
    borderColor: colors.borderCyan,
    backgroundColor: colors.cyanSofter,
  },
  dot: { width: 9, height: 9, borderRadius: 5 },
  flex1: { flex: 1 },
  batchName: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  batchMeta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  privacyNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "rgba(16, 185, 129, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.22)",
    borderRadius: radius.md,
    padding: 11,
  },
  privacyTxt: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textSecondary,
    lineHeight: 16,
  },
});
