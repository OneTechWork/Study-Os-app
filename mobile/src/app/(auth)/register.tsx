import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  User,
} from "lucide-react-native";
import {
  AppHeader,
  GlassDivider,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  ProgressBar,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { EMAIL_REGEX } from "@/lib/constants";
import { supabase } from "@/lib/supabase";
import { enterSection } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

function computePasswordStrength(pw: string) {
  if (!pw) return { score: 0, label: "", color: colors.textSubtle };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 0.25, label: "Weak", color: colors.rose };
  if (score === 2) return { score: 0.5, label: "Fair", color: colors.amber };
  if (score === 3) return { score: 0.75, label: "Good", color: colors.cyan };
  return { score: 1, label: "Strong", color: colors.emeraldBright };
}

export default function RegisterScreen() {
  const { configured } = useAuth();
  const { showToast } = useToast();
  const { isReducedMotion } = useMotion();

  const [fullName, setFullName] = useState("");
  const [className, setClassName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);

  const strength = useMemo(() => computePasswordStrength(password), [password]);

  const handleRegister = async () => {
    setError(null);
    if (!configured) {
      setError("Configure EXPO_PUBLIC_SUPABASE_URL & ANON_KEY in mobile/.env first.");
      return;
    }
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
            class_name: className.trim() || null,
          },
        },
      });

      if (signUpErr) {
        if (signUpErr.message.toLowerCase().includes("already registered")) {
          setError(
            "An account with this email already exists. Try signing in or resetting your password.",
          );
          return;
        }
        setError(signUpErr.message);
        return;
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setError("An account with this email already exists. Please sign in.");
        return;
      }

      if (!data.session) {
        setPendingEmail(cleanEmail);
        showToast("Verification code sent to your email", "info");
        return;
      }

      const { error: profileErr } = await supabase.from("profiles").upsert(
        {
          id: data.user!.id,
          full_name: cleanName,
          class_name: className.trim() || null,
        },
        { onConflict: "id" },
      );
      if (profileErr) {
        showToast("Account created; profile sync will retry shortly.", "info");
      } else {
        showToast("Student account created", "success");
      }
      router.replace("/onboarding");
    } catch {
      setError("Network error while creating your account.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!pendingEmail) return;
    setError(null);
    const cleanToken = otp.replace(/\s+/g, "");
    if (!/^\d{6,8}$/.test(cleanToken)) {
      setError("Enter the 6–8 digit verification code sent to your email.");
      return;
    }

    setVerifying(true);
    try {
      const { data, error: verifyErr } = await supabase.auth.verifyOtp({
        email: pendingEmail,
        token: cleanToken,
        type: "signup",
      });
      if (verifyErr) {
        setError(verifyErr.message);
        return;
      }
      if (data.user) {
        await supabase.from("profiles").upsert(
          {
            id: data.user.id,
            full_name: fullName.trim() || pendingEmail.split("@")[0],
            class_name: className.trim() || null,
          },
          { onConflict: "id" },
        );
      }
      showToast("Email verified! Let's personalize StudyOS.", "success");
      router.replace("/onboarding");
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!pendingEmail) return;
    setVerifying(true);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
      });
      if (resendErr) showToast(resendErr.message, "error");
      else showToast("Verification code resent", "info");
    } finally {
      setVerifying(false);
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
          overline={pendingEmail ? "EMAIL CHECK" : "02 · NEW STUDENT"}
          title={pendingEmail ? "Verify Email" : "Create Account"}
          subtitle={
            pendingEmail
              ? "Check your inbox or spam folder"
              : "Set up your private academic workspace"
          }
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
          {pendingEmail ? (
            <View style={styles.form}>
              <Text style={styles.otpTitle}>We emailed a verification code to</Text>
              <Text style={styles.otpEmail}>{pendingEmail}</Text>
              <GlassInput
                label="Verification Code"
                placeholder="123456"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={8}
                leftIcon={<KeyRound size={17} color={colors.textSubtle} />}
              />
              {error ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={15} color={colors.roseBright} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}
              <PrimaryButton
                title="Verify & Start Studying"
                onPress={handleVerifyOtp}
                loading={verifying}
                size="lg"
                pill
                fullWidth
              />
              <View style={styles.rowBetween}>
                <Pressable onPress={handleResend} disabled={verifying} hitSlop={8}>
                  <Text style={styles.link}>Resend code</Text>
                </Pressable>
                <Pressable
                  hitSlop={8}
                  onPress={() => {
                    setPendingEmail(null);
                    setOtp("");
                    setError(null);
                  }}
                  disabled={verifying}
                >
                  <Text style={styles.muted}>Change email</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.groupLabel}>IDENTITY</Text>
              <GlassInput
                label="Full Name"
                placeholder="Aarav Sharma"
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
                leftIcon={<User size={17} color={colors.textSubtle} />}
              />
              <GlassInput
                label="Class / Exam Track (Optional)"
                placeholder="Class 12 · JEE / NEET / B.Tech"
                value={className}
                onChangeText={setClassName}
                leftIcon={<GraduationCap size={17} color={colors.textSubtle} />}
              />

              <GlassDivider fadeEdges style={styles.groupDivider} />
              <Text style={styles.groupLabel}>CREDENTIALS</Text>

              <GlassInput
                label="Email Address"
                placeholder="you@student.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                leftIcon={<Mail size={17} color={colors.textSubtle} />}
              />
              <View style={styles.pwWrap}>
                <GlassInput
                  label="Password"
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  leftIcon={<Lock size={17} color={colors.textSubtle} />}
                  rightSlot={
                    <Pressable
                      onPress={() => setShowPassword((v) => !v)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff size={18} color={colors.textMuted} />
                      ) : (
                        <Eye size={18} color={colors.textMuted} />
                      )}
                    </Pressable>
                  }
                />
                {password.length > 0 ? (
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
              </View>

              {error ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={15} color={colors.roseBright} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <PrimaryButton
                title="Create Student Account"
                onPress={handleRegister}
                loading={loading}
                size="lg"
                pill
                fullWidth
                style={styles.submitBtn}
                rightIcon={<ArrowRight size={17} color="#FFFFFF" />}
              />
            </View>
          )}
        </GlassSurface>
      </Animated.View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Already have an account?</Text>
        <Pressable
          onPress={() => router.replace("/(auth)/login")}
          disabled={loading || verifying}
          hitSlop={10}
        >
          <Text style={styles.footerLink}>Sign In</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.xl,
  },
  panelInner: {
    padding: spacing.xl,
  },
  form: {
    gap: spacing.md,
  },
  groupLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSubtle,
    letterSpacing: 1.2,
  },
  groupDivider: {
    marginVertical: 2,
  },
  pwWrap: {
    gap: 8,
  },
  strengthRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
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
  submitBtn: {
    marginTop: 4,
  },
  otpTitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
  },
  otpEmail: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    color: colors.cyan,
    marginTop: -6,
    marginBottom: 4,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  link: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13,
    color: colors.cyan,
  },
  muted: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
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
    lineHeight: 17,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  footerText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
  },
  footerLink: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13.5,
    color: colors.cyan,
  },
});
