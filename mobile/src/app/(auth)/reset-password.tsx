import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import Animated, { ZoomIn } from "react-native-reanimated";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from "lucide-react-native";
import {
  AppHeader,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  ProgressBar,
  Screen,
} from "@/components/ui";
import { useMotion } from "@/context/MotionContext";
import { updateStudentPassword } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { enterSection, motionEasing } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

function getStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: "", score: 0, color: colors.textSubtle };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: "Weak", score: 0.25, color: colors.rose };
  if (score === 2) return { label: "Fair", score: 0.5, color: colors.amber };
  if (score === 3) return { label: "Good", score: 0.75, color: colors.cyan };
  return { label: "Strong", score: 1, color: colors.emeraldBright };
}

export default function ResetPasswordScreen() {
  const { isReducedMotion } = useMotion();
  const params = useLocalSearchParams<{
    code?: string;
    token_hash?: string;
    type?: string;
  }>();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;

    async function hydrateRecoverySession() {
      try {
        if (params.code) {
          await supabase.auth.exchangeCodeForSession(String(params.code));
        } else if (params.token_hash && params.type) {
          await supabase.auth.verifyOtp({
            token_hash: String(params.token_hash),
            type: "recovery",
          });
        } else {
          const initialUrl = await Linking.getInitialURL();
          if (initialUrl && initialUrl.includes("#")) {
            const hash = initialUrl.split("#")[1] ?? "";
            const sp = new URLSearchParams(hash);
            const access_token = sp.get("access_token");
            const refresh_token = sp.get("refresh_token");
            if (access_token && refresh_token) {
              await supabase.auth.setSession({ access_token, refresh_token });
            }
          }
        }
      } catch {
        // Fall through to session check
      } finally {
        if (active) setReady(true);
      }
    }

    hydrateRecoverySession();

    return () => {
      active = false;
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, [params.code, params.token_hash, params.type]);

  const strength = useMemo(() => getStrength(newPassword), [newPassword]);
  const rules = useMemo(
    () => [
      { label: "At least 8 characters", met: newPassword.length >= 8 },
      { label: "Upper & lowercase letters", met: /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword) },
      { label: "Includes a number", met: /\d/.test(newPassword) },
      { label: "Passwords match", met: confirmPassword.length > 0 && newPassword === confirmPassword },
    ],
    [newPassword, confirmPassword],
  );

  const handleSave = async () => {
    setError(null);
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await updateStudentPassword(newPassword, confirmPassword);
      if (!res.success) {
        setError(res.error ?? "Unable to update password.");
        return;
      }
      setDone(true);
      redirectTimerRef.current = setTimeout(() => {
        router.replace("/");
      }, 1200);
    } finally {
      setLoading(false);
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
          overline="SECURITY UPDATE"
          title="New Password"
          subtitle="Choose a strong password for your account"
        />
      }
    >
      <Animated.View entering={enterSection(0, isReducedMotion)}>
        <GlassSurface
          material="frosted"
          borderRadius={radius.xl}
          blurIntensity={22}
          contentStyle={styles.panelInner}
        >
          {done ? (
            <View style={styles.doneBlock}>
              <Animated.View
                entering={
                  isReducedMotion
                    ? undefined
                    : ZoomIn.duration(360).easing(motionEasing.calm)
                }
                style={styles.doneOrb}
              >
                <CheckCircle2 size={32} color={colors.emeraldBright} />
              </Animated.View>
              <Text style={styles.doneTitle}>Password Updated</Text>
              <Text style={styles.doneText}>Taking you back to StudyOS...</Text>
            </View>
          ) : (
            <View style={styles.form}>
              <GlassInput
                label="New Password"
                placeholder="Minimum 8 characters"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showPw}
                autoCapitalize="none"
                leftIcon={<Lock size={17} color={colors.textSubtle} />}
                rightSlot={
                  <Pressable onPress={() => setShowPw((v) => !v)} hitSlop={10}>
                    {showPw ? (
                      <EyeOff size={18} color={colors.textMuted} />
                    ) : (
                      <Eye size={18} color={colors.textMuted} />
                    )}
                  </Pressable>
                }
              />

              {newPassword.length > 0 ? (
                <View style={styles.strengthRow}>
                  <View style={styles.strengthBarWrap}>
                    <ProgressBar
                      progress={strength.score}
                      height={3.5}
                      color={strength.color}
                    />
                  </View>
                  <Text style={[styles.strengthLabel, { color: strength.color }]}>
                    {strength.label}
                  </Text>
                </View>
              ) : null}

              <GlassInput
                label="Confirm Password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPw}
                autoCapitalize="none"
                leftIcon={<ShieldCheck size={17} color={colors.textSubtle} />}
              />

              <View style={styles.checklist}>
                {rules.map((r) => (
                  <View key={r.label} style={styles.checkRow}>
                    <View style={[styles.checkDot, r.met && styles.checkDotMet]}>
                      {r.met ? <Check size={10} color="#070A12" strokeWidth={3} /> : null}
                    </View>
                    <Text style={[styles.checkLabel, r.met && styles.checkLabelMet]}>
                      {r.label}
                    </Text>
                  </View>
                ))}
              </View>

              {error ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={15} color={colors.roseBright} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <PrimaryButton
                title={ready ? "Update Password" : "Verifying link..."}
                onPress={handleSave}
                loading={loading || !ready}
                size="lg"
                pill
                fullWidth
              />
            </View>
          )}
        </GlassSurface>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  panelInner: {
    padding: spacing.xl,
  },
  form: {
    gap: spacing.md + 2,
  },
  strengthRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: -6,
  },
  strengthBarWrap: {
    flex: 1,
  },
  strengthLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11,
    minWidth: 44,
    textAlign: "right",
  },
  checklist: {
    gap: 8,
    paddingTop: 2,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  checkDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkDotMet: {
    backgroundColor: colors.emeraldBright,
    borderColor: colors.emeraldBright,
  },
  checkLabel: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textSubtle,
  },
  checkLabelMet: {
    color: colors.textSecondary,
  },
  doneBlock: {
    alignItems: "center",
    gap: 10,
    paddingVertical: spacing.xl,
  },
  doneOrb: {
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
  doneTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 19,
    color: colors.textPrimary,
  },
  doneText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.28)",
    borderRadius: radius.sm,
    padding: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.roseBright,
  },
});
