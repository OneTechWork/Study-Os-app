import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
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
  Button,
  GlassCard,
  Input,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { EMAIL_REGEX } from "@/lib/constants";
import { supabase } from "@/lib/supabase";
import { colors, radius, spacing } from "@/theme/tokens";

export default function RegisterScreen() {
  const { configured } = useAuth();
  const { showToast } = useToast();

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

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError("An account with this email already exists. Please sign in.");
        return;
      }

      if (!data.session) {
        setPendingEmail(cleanEmail);
        showToast("Verification code sent to your email.", "info");
        return;
      }

      // Immediate session: sync profile safely and check error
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
        showToast("Student account created!", "success");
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
      else showToast("Verification code resent!", "info");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Screen scroll keyboardAware contentContainerStyle={styles.content}>
      <AppHeader
        title={pendingEmail ? "Verify Email" : "Create Account"}
        subtitle={
          pendingEmail
            ? "Check your inbox or spam folder"
            : "Your free student academic workspace"
        }
      />

      <GlassCard style={styles.card}>
        {pendingEmail ? (
          <View style={styles.form}>
            <Text style={styles.otpTitle}>We emailed a code to</Text>
            <Text style={styles.otpEmail}>{pendingEmail}</Text>
            <Input
              label="Verification Code (6–8 digits)"
              placeholder="123456"
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              maxLength={8}
              leftIcon={<KeyRound size={17} color={colors.textMuted} />}
            />
            {error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={15} color={colors.roseBright} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
            <Button
              title="Verify & Start Studying"
              onPress={handleVerifyOtp}
              loading={verifying}
              size="lg"
              fullWidth
            />
            <View style={styles.rowBetween}>
              <Pressable onPress={handleResend} disabled={verifying}>
                <Text style={styles.link}>Resend code</Text>
              </Pressable>
              <Pressable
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
            <Input
              label="Full Name"
              placeholder="Aarav Sharma"
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
              leftIcon={<User size={17} color={colors.textMuted} />}
            />
            <Input
              label="Class / Exam Track (Optional)"
              placeholder="Class 12 · JEE / NEET / B.Tech"
              value={className}
              onChangeText={setClassName}
              leftIcon={<GraduationCap size={17} color={colors.textMuted} />}
            />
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
              label="Password (min 8 characters)"
              placeholder="Create a strong password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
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

            {error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={15} color={colors.roseBright} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Button
              title="Create Student Account"
              onPress={handleRegister}
              loading={loading}
              size="lg"
              fullWidth
              rightIcon={<ArrowRight size={17} color={colors.textPrimary} />}
            />
          </View>
        )}
      </GlassCard>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Already have an account?</Text>
        <Pressable
          onPress={() => router.replace("/(auth)/login")}
          disabled={loading || verifying}
          hitSlop={8}
        >
          <Text style={styles.footerLink}>Sign In</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  card: {
    padding: spacing.xl,
  },
  form: {
    gap: spacing.md,
  },
  otpTitle: {
    fontSize: 13,
    color: colors.textMuted,
  },
  otpEmail: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.cyan,
    marginBottom: 4,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  link: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.violetBright,
  },
  muted: {
    fontSize: 13,
    color: colors.textMuted,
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
});
