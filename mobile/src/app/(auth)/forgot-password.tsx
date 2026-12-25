import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated, { ZoomIn } from "react-native-reanimated";
import { AlertCircle, CheckCircle2, Mail, Send } from "lucide-react-native";
import {
  AppHeader,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  Screen,
} from "@/components/ui";
import { useMotion } from "@/context/MotionContext";
import { EMAIL_REGEX } from "@/lib/constants";
import { createRecoveryClient, isSupabaseConfigured } from "@/lib/supabase";
import { enterSection, motionEasing } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function ForgotPasswordScreen() {
  const { isReducedMotion } = useMotion();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const handleSend = async () => {
    setError(null);
    setSentMessage(null);
    if (!isSupabaseConfigured) {
      setError("Supabase environment variables are not configured.");
      return;
    }
    const clean = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(clean)) {
      setError("Please enter your registered email address.");
      return;
    }
    setLoading(true);
    try {
      const recoveryClient = createRecoveryClient();
      const { error: resetErr } = await recoveryClient.auth.resetPasswordForEmail(
        clean,
        { redirectTo: "studyos://reset-password" },
      );
      if (resetErr) {
        setError(resetErr.message);
        return;
      }
      setSentMessage(
        `Reset instructions sent to ${clean}. Open the link on this phone to jump straight back into StudyOS.`,
      );
    } catch {
      setError("Network error while sending reset email.");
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
          overline="ACCOUNT RECOVERY"
          title="Reset Password"
          subtitle="We'll email you a secure sign-in link"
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
          {sentMessage ? (
            <View style={styles.successBlock}>
              <Animated.View
                entering={
                  isReducedMotion
                    ? undefined
                    : ZoomIn.duration(360).easing(motionEasing.calm)
                }
                style={styles.successOrb}
              >
                <CheckCircle2 size={30} color={colors.emeraldBright} />
              </Animated.View>
              <Text style={styles.successTitle}>Check your inbox</Text>
              <Text style={styles.successBody}>{sentMessage}</Text>
              <PrimaryButton
                title="Back to Sign In"
                pill
                size="lg"
                onPress={() => router.replace("/(auth)/login")}
                fullWidth
              />
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.desc}>
                Enter the email linked to your StudyOS student account. Your
                progress and coaching sync stay completely untouched.
              </Text>
              <GlassInput
                label="Registered Email"
                placeholder="you@student.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                leftIcon={<Mail size={17} color={colors.textSubtle} />}
              />
              {error ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={15} color={colors.roseBright} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}
              <PrimaryButton
                title="Send Reset Link"
                onPress={handleSend}
                loading={loading}
                size="lg"
                pill
                fullWidth
                icon={<Send size={16} color="#FFFFFF" />}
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
    gap: spacing.lg,
  },
  desc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    lineHeight: 20,
  },
  successBlock: {
    alignItems: "center",
    gap: 12,
    paddingVertical: spacing.md,
  },
  successOrb: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.34)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  successTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 19,
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  successBody: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 10,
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
