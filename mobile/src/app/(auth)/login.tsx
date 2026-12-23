import React, { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react-native";
import { Badge, Button, GlassCard, Input, Screen } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { EMAIL_REGEX } from "@/lib/constants";
import { checkIsInstituteAccount } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { colors, radius, spacing } from "@/theme/tokens";

export default function LoginScreen() {
  const { configured } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Unconfirmed email OTP recovery (fixes web audit gap!)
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

      showToast("Welcome back to StudyOS!", "success");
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
        showToast("Fresh verification code sent!", "info");
      }
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <Screen scroll keyboardAware contentContainerStyle={styles.content}>
      <View style={styles.brandBlock}>
        <View style={styles.logoFrame}>
          <Image
            source={require("../../../assets/studyos-icon-3d.webp")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Badge
          label="STUDENT EDITION"
          variant="cyan"
          icon={<ShieldCheck size={12} color={colors.cyan} />}
        />
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>
          Sign in with your StudyOS student account to sync your timetable,
          focus streaks, tasks, and exams across web and Android.
        </Text>
      </View>

      {!configured ? (
        <GlassCard variant="danger" style={styles.envBanner}>
          <View style={styles.envRow}>
            <AlertCircle size={18} color={colors.roseBright} />
            <Text style={styles.envTitle}>Supabase env keys needed</Text>
          </View>
          <Text style={styles.envText}>
            Copy mobile/.env.example to mobile/.env and fill in
            EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (never
            the service role key).
          </Text>
        </GlassCard>
      ) : null}

      <GlassCard style={styles.card}>
        {needsOtpEmail ? (
          <View style={styles.form}>
            <Text style={styles.otpHeading}>Verify {needsOtpEmail}</Text>
            <Text style={styles.otpDesc}>
              Enter the verification code from your inbox or resend a fresh one.
            </Text>
            <Input
              label="Verification Code"
              placeholder="Enter 6–8 digit code"
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              maxLength={8}
              leftIcon={<KeyRound size={17} color={colors.textMuted} />}
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <Button
              title="Verify & Continue"
              onPress={handleVerifyPendingOtp}
              loading={otpLoading}
              fullWidth
            />
            <View style={styles.rowBetween}>
              <Pressable onPress={handleResendOtp} disabled={otpLoading}>
                <Text style={styles.linkText}>Resend code</Text>
              </Pressable>
              <Pressable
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
            <Input
              label="Email Address"
              placeholder="you@student.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              leftIcon={<Mail size={17} color={colors.textMuted} />}
            />
            <Input
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="password"
              leftIcon={<Lock size={17} color={colors.textMuted} />}
              rightSlot={
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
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
              hitSlop={8}
            >
              <Text style={styles.linkText}>Forgot password?</Text>
            </Pressable>

            {error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={15} color={colors.roseBright} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={loading}
              size="lg"
              fullWidth
              rightIcon={<ArrowRight size={17} color={colors.textPrimary} />}
            />
          </View>
        )}
      </GlassCard>

      <View style={styles.footer}>
        <Text style={styles.footerText}>New to StudyOS?</Text>
        <Pressable
          onPress={() => router.push("/(auth)/register")}
          disabled={loading}
          hitSlop={8}
        >
          <Text style={styles.footerLink}>Create Student Account</Text>
        </Pressable>
      </View>

      <Text style={styles.legalNote}>
        Teachers & coaching admins: use the StudyOS web portal to manage
        institutes.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: "center",
    paddingVertical: spacing.xxl,
    gap: spacing.lg,
  },
  brandBlock: {
    alignItems: "center",
    gap: 10,
  },
  logoFrame: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: "rgba(139, 92, 246, 0.14)",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  logo: {
    width: 52,
    height: 52,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: -0.6,
    marginTop: 2,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 320,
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
    fontSize: 13,
    fontWeight: "700",
    color: colors.roseBright,
  },
  envText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  card: {
    padding: spacing.xl,
  },
  form: {
    gap: spacing.md,
  },
  forgotWrap: {
    alignSelf: "flex-end",
  },
  linkText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.violetBright,
  },
  mutedLink: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textMuted,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  otpHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  otpDesc: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.32)",
    borderRadius: radius.sm,
    padding: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: colors.roseBright,
    fontWeight: "500",
    lineHeight: 17,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  footerText: {
    fontSize: 13,
    color: colors.textMuted,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.cyan,
  },
  legalNote: {
    fontSize: 11,
    color: colors.textSubtle,
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 16,
  },
});
