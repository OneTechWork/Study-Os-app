import React, { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
} from "lucide-react-native";
import {
  GlassCard,
  GlassDivider,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { checkIsInstituteAccount } from "@/lib/api";
import { EMAIL_REGEX } from "@/lib/constants";
import { supabase } from "@/lib/supabase";
import { enterSection } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function LoginScreen() {
  const { configured } = useAuth();
  const { showToast } = useToast();
  const { isReducedMotion } = useMotion();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [needsOtpEmail, setNeedsOtpEmail] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);

  const handleLogin = async () => {
    setError(null);
    if (!configured) {
      setError(
        "Supabase is not configured yet. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env.",
      );
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (authErr) {
        if (authErr.message.toLowerCase().includes("email not confirmed")) {
          setNeedsOtpEmail(cleanEmail);
          setError("Verify your email code first to unlock your account.");
          return;
        }
        if (authErr.message.toLowerCase().includes("invalid login")) {
          setError("Incorrect email or password.");
          return;
        }
        setError(authErr.message);
        return;
      }

      if (!data.user) {
        setError("Unable to start session. Please try again.");
        return;
      }

      const isInst = await checkIsInstituteAccount(data.user);
      if (isInst) {
        router.replace("/institute-blocked");
        return;
      }

      showToast("Welcome back to StudyOS", "success");
      router.replace("/");
    } catch {
      setError("Network error while signing in. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPendingOtp = async () => {
    if (!needsOtpEmail) return;
    const cleanToken = otp.replace(/\s+/g, "");
    if (!/^\d{6,8}$/.test(cleanToken)) {
      setError("Enter the 6–8 digit verification code sent to your email.");
      return;
    }
    setOtpLoading(true);
    setError(null);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: needsOtpEmail,
        token: cleanToken,
        type: "signup",
      });
      if (verifyErr) {
        setError(verifyErr.message);
        return;
      }
      showToast("Email verified! Signing you in...", "success");
      router.replace("/");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!needsOtpEmail) return;
    setOtpLoading(true);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: needsOtpEmail,
      });
      if (resendErr) {
        showToast(resendErr.message, "error");
      } else {
        showToast("Fresh verification code sent", "info");
      }
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <Screen
      scroll
      keyboardAware
      auroraIntensity="auth"
      provideBlurTarget
      contentContainerStyle={styles.content}
    >
      <Animated.View entering={enterSection(0, isReducedMotion)} style={styles.brandBlock}>
        <GlassSurface
          material="aurora"
          borderRadius={24}
          blurIntensity={0}
          style={styles.logoFrame}
        >
          <Image
            source={require("../../../assets/studyos-icon-3d.webp")}
            style={styles.logo}
            resizeMode="contain"
          />
        </GlassSurface>
        <Text style={styles.overline}>01 · STUDENT PORTAL</Text>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>
          Pick up your focus streaks, schedule, and coaching sync right where you left off.
        </Text>
      </Animated.View>

      {!configured ? (
        <GlassCard variant="danger" style={styles.envBanner}>
          <View style={styles.envRow}>
            <AlertCircle size={17} color={colors.roseBright} />
            <Text style={styles.envTitle}>Supabase env keys needed</Text>
          </View>
          <Text style={styles.envText}>
            Copy mobile/.env.example to mobile/.env and fill in
            EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.
          </Text>
        </GlassCard>
      ) : null}

      <Animated.View entering={enterSection(1, isReducedMotion)}>
        <GlassSurface
          material="frosted"
          borderRadius={radius.xl}
          blurIntensity={24}
          contentStyle={styles.panelInner}
        >
          {needsOtpEmail ? (
            <View style={styles.form}>
              <Text style={styles.otpHeading}>Verify your email</Text>
              <Text style={styles.otpDesc}>
                Enter the verification code sent to{" "}
                <Text style={styles.otpEmail}>{needsOtpEmail}</Text>.
              </Text>
              <GlassInput
                label="Verification Code"
                placeholder="6–8 digit code"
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
                title="Verify & Continue"
                onPress={handleVerifyPendingOtp}
                loading={otpLoading}
                size="lg"
                pill
                fullWidth
              />
              <View style={styles.rowBetween}>
                <Pressable onPress={handleResendOtp} disabled={otpLoading} hitSlop={8}>
                  <Text style={styles.linkText}>Resend code</Text>
                </Pressable>
                <Pressable
                  hitSlop={8}
                  onPress={() => {
                    setNeedsOtpEmail(null);
                    setOtp("");
                    setError(null);
                  }}
                >
                  <Text style={styles.mutedLink}>Back to login</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.form}>
              <GlassInput
                label="Email"
                placeholder="you@student.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                leftIcon={<Mail size={17} color={colors.textSubtle} />}
              />
              <GlassInput
                label="Password"
                placeholder="Enter your password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="password"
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

              <Pressable
                onPress={() => router.push("/(auth)/forgot-password")}
                style={styles.forgotWrap}
                hitSlop={10}
              >
                <Text style={styles.linkText}>Forgot password?</Text>
              </Pressable>

              {error ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={15} color={colors.roseBright} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <PrimaryButton
                title="Sign In"
                onPress={handleLogin}
                loading={loading}
                size="lg"
                pill
                fullWidth
                rightIcon={<ArrowRight size={17} color="#FFFFFF" />}
              />
            </View>
          )}
        </GlassSurface>
      </Animated.View>

      <Animated.View entering={enterSection(2, isReducedMotion)} style={styles.footerWrap}>
        <GlassDivider fadeEdges />
        <View style={styles.footer}>
          <Text style={styles.footerText}>New to StudyOS?</Text>
          <Pressable
            onPress={() => router.push("/(auth)/register")}
            disabled={loading}
            hitSlop={10}
          >
            <Text style={styles.footerLink}>Create account</Text>
          </Pressable>
        </View>
        <Text style={styles.legalNote}>
          Teachers & coaching admins manage batches on the StudyOS web portal.
        </Text>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: "center",
    paddingVertical: spacing.xxxl,
    gap: spacing.xl,
  },
  brandBlock: {
    alignItems: "center",
    gap: 8,
  },
  logoFrame: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  logo: {
    width: 50,
    height: 50,
  },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10.5,
    color: colors.cyan,
    letterSpacing: 1.4,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 30,
    lineHeight: 36,
    color: colors.textPrimary,
    letterSpacing: -0.75,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 300,
  },
  envBanner: {
    gap: 6,
  },
  envRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  envTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13,
    color: colors.roseBright,
  },
  envText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  panelInner: {
    padding: spacing.xl,
  },
  form: {
    gap: spacing.md + 2,
  },
  forgotWrap: {
    alignSelf: "flex-end",
    marginTop: -4,
  },
  linkText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.cyan,
  },
  mutedLink: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textMuted,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  otpHeading: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 17,
    color: colors.textPrimary,
  },
  otpDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
  },
  otpEmail: {
    fontFamily: FONT_FAMILY.semiBold,
    color: colors.cyan,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.28)",
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.roseBright,
    lineHeight: 17,
  },
  footerWrap: {
    gap: spacing.lg,
    marginTop: 4,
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
  legalNote: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textSubtle,
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 16,
  },
});
