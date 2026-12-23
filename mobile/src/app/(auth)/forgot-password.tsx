import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { AlertCircle, CheckCircle2, Mail, Send } from "lucide-react-native";
import {
  AppHeader,
  Button,
  GlassCard,
  Input,
  Screen,
} from "@/components/ui";
import { EMAIL_REGEX } from "@/lib/constants";
import { createRecoveryClient, isSupabaseConfigured } from "@/lib/supabase";
import { colors, radius, spacing } from "@/theme/tokens";

export default function ForgotPasswordScreen() {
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
        `Reset instructions sent to ${clean}. Open the link on this phone to jump straight back into StudyOS, or use the recovery link in your browser.`,
      );
    } catch {
      setError("Network error while sending reset email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll keyboardAware contentContainerStyle={styles.content}>
      <AppHeader
        title="Reset Password"
        subtitle="Recover access to your student workspace"
      />

      <GlassCard style={styles.card}>
        {sentMessage ? (
          <View style={styles.successBlock}>
            <View style={styles.successOrb}>
              <CheckCircle2 size={28} color={colors.emeraldBright} />
            </View>
            <Text style={styles.successTitle}>Check your inbox</Text>
            <Text style={styles.successBody}>{sentMessage}</Text>
            <Button
              title="Back to Sign In"
              onPress={() => router.replace("/(auth)/login")}
              fullWidth
            />
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.desc}>
              Enter the email linked to your StudyOS student account. We will
              send a secure recovery link right away.
            </Text>
            <Input
              label="Registered Email"
              placeholder="you@student.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              leftIcon={<Mail size={17} color={colors.textMuted} />}
            />
            {error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={15} color={colors.roseBright} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
            <Button
              title="Send Reset Link"
              onPress={handleSend}
              loading={loading}
              size="lg"
              fullWidth
              icon={<Send size={16} color={colors.textPrimary} />}
            />
          </View>
        )}
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  card: {
    padding: spacing.xl,
  },
  form: {
    gap: spacing.md,
  },
  desc: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
  },
  successBlock: {
    alignItems: "center",
    gap: 12,
    paddingVertical: spacing.md,
  },
  successOrb: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.36)",
    alignItems: "center",
    justifyContent: "center",
  },
  successTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  successBody: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 8,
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
  },
});
