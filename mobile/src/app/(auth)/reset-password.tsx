import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from "lucide-react-native";
import {
  AppHeader,
  Button,
  GlassCard,
  Input,
  Screen,
} from "@/components/ui";
import { updateStudentPassword } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { colors, radius, spacing } from "@/theme/tokens";

function getStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: "", score: 0, color: colors.textSubtle };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: "Weak", score: 1, color: colors.rose };
  if (score === 2) return { label: "Fair", score: 2, color: colors.amber };
  if (score === 3) return { label: "Good", score: 3, color: colors.cyan };
  return { label: "Strong", score: 4, color: colors.emeraldBright };
}

export default function ResetPasswordScreen() {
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

  const strength = getStrength(newPassword);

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
      // Properly cleaned timeout on unmount (fixes web audit bug!)
      redirectTimerRef.current = setTimeout(() => {
        router.replace("/");
      }, 1200);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll keyboardAware contentContainerStyle={styles.content}>
      <AppHeader
        title="New Password"
        subtitle="Set a secure password for your account"
      />
      <GlassCard style={styles.card}>
        {done ? (
          <View style={styles.doneBlock}>
            <CheckCircle2 size={36} color={colors.emeraldBright} />
            <Text style={styles.doneTitle}>Password Updated</Text>
            <Text style={styles.doneText}>Taking you back to StudyOS...</Text>
          </View>
        ) : (
          <View style={styles.form}>
            <Input
              label="New Password"
              placeholder="Minimum 8 characters"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry={!showPw}
              autoCapitalize="none"
              leftIcon={<Lock size={17} color={colors.textMuted} />}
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
              <View style={styles.meterWrap}>
                <View style={styles.meterBars}>
                  {[1, 2, 3, 4].map((step) => (
                    <View
                      key={step}
                      style={[
                        styles.meterSeg,
                        step <= strength.score && {
                          backgroundColor: strength.color,
                        },
                      ]}
                    />
                  ))}
                </View>
                <Text style={[styles.meterLabel, { color: strength.color }]}>
                  {strength.label}
                </Text>
              </View>
            ) : null}

            <Input
              label="Confirm Password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPw}
              autoCapitalize="none"
              leftIcon={<ShieldCheck size={17} color={colors.textMuted} />}
            />

            {error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={15} color={colors.roseBright} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Button
              title={ready ? "Update Password" : "Verifying link..."}
              onPress={handleSave}
              loading={loading || !ready}
              size="lg"
              fullWidth
            />
          </View>
        )}
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  card: { padding: spacing.xl },
  form: { gap: spacing.md },
  meterWrap: { flexDirection: "row", alignItems: "center", gap: 10 },
  meterBars: { flex: 1, flexDirection: "row", gap: 5 },
  meterSeg: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  meterLabel: { fontSize: 11, fontWeight: "700", width: 46, textAlign: "right" },
  doneBlock: { alignItems: "center", gap: 10, paddingVertical: spacing.xl },
  doneTitle: { fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  doneText: { fontSize: 13, color: colors.textMuted },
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
  errorText: { flex: 1, fontSize: 12, color: colors.roseBright },
});
