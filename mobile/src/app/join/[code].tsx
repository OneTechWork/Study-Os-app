import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  MapPin,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  Button,
  GlassCard,
  Input,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { joinInstituteByCode, previewInstituteByCode } from "@/lib/api";
import { formatRepeatDaysLabel, formatTime12h } from "@/lib/date-utils";
import type { InstitutePreview } from "@/types";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

export default function JoinInstituteScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, refreshProfile } = useAuth();
  const { refreshWorkspace } = useWorkspace();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<InstitutePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [rollNo, setRollNo] = useState("");
  const [joining, setJoining] = useState(false);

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
      showToast(`Joined ${res.data?.instituteName ?? preview.name}!`, "success");
      router.replace("/(tabs)/timetable");
    } finally {
      setJoining(false);
    }
  };

  return (
    <Screen scroll keyboardAware contentContainerStyle={styles.content}>
      <AppHeader
        title="Join Institute"
        subtitle={`Code: ${String(code ?? "").toUpperCase()}`}
      />

      {!session ? (
        <GlassCard style={styles.centerCard}>
          <Building2 size={32} color={colors.violetBright} />
          <Text style={styles.title}>Sign in first</Text>
          <Text style={styles.body}>
            Please sign in with your StudyOS student account to accept this
            coaching invite.
          </Text>
          <Button
            title="Sign In"
            onPress={() => router.replace("/(auth)/login")}
            fullWidth
          />
        </GlassCard>
      ) : loading ? (
        <GlassCard style={styles.centerCard}>
          <ActivityIndicator size="large" color={colors.violetBright} />
          <Text style={styles.body}>Verifying invite link...</Text>
        </GlassCard>
      ) : error || !preview ? (
        <GlassCard variant="danger" style={styles.centerCard}>
          <AlertCircle size={32} color={colors.roseBright} />
          <Text style={styles.title}>Invite Unavailable</Text>
          <Text style={styles.body}>{error ?? "Invite code not found."}</Text>
          <Button
            title="Go Back"
            variant="secondary"
            onPress={() => router.back()}
            fullWidth
          />
        </GlassCard>
      ) : (
        <>
          <GlassCard variant="highlight" style={styles.instCard}>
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
          </GlassCard>

          {preview.linkStatus === "active" ? (
            <GlassCard variant="emerald" style={styles.centerCard}>
              <CheckCircle2 size={28} color={colors.emeraldBright} />
              <Text style={styles.title}>Already Connected</Text>
              <Text style={styles.body}>
                You are already enrolled at {preview.name}.
              </Text>
              <Button
                title="View Timetable"
                onPress={() => router.replace("/(tabs)/timetable")}
                fullWidth
              />
            </GlassCard>
          ) : preview.linkStatus === "removed" ? (
            <GlassCard variant="danger" style={styles.centerCard}>
              <AlertCircle size={28} color={colors.roseBright} />
              <Text style={styles.title}>Access Removed</Text>
              <Text style={styles.body}>
                Ask your teacher to reconnect you using your SOS Sync Key inside
                Profile.
              </Text>
            </GlassCard>
          ) : (
            <GlassCard style={styles.formCard}>
              {preview.batches.length > 0 ? (
                <View style={styles.batchGroup}>
                  <Text style={styles.label}>Select Batch (Optional)</Text>
                  {preview.batches.map((b) => {
                    const active = selectedBatchId === b.id;
                    const pal = SUBJECT_PALETTES[b.color];
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() =>
                          setSelectedBatchId(active ? null : b.id)
                        }
                        style={[
                          styles.batchRow,
                          active && styles.batchRowActive,
                        ]}
                      >
                        <View
                          style={[styles.dot, { backgroundColor: pal.hex }]}
                        />
                        <View style={styles.flex1}>
                          <Text style={styles.batchName}>{b.name}</Text>
                          <Text style={styles.batchMeta}>
                            {b.subjectName} · {formatRepeatDaysLabel(b.repeatDays)} ·{" "}
                            {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <Input
                label="Roll Number (Optional)"
                placeholder="e.g. A-14"
                value={rollNo}
                onChangeText={setRollNo}
              />

              <Button
                title={`Join ${preview.name}`}
                onPress={handleJoin}
                loading={joining}
                size="lg"
                fullWidth
              />
            </GlassCard>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  centerCard: { alignItems: "center", gap: 12, padding: spacing.xxl },
  instCard: { alignItems: "center", gap: 8, padding: spacing.xl },
  iconOrb: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: { fontSize: 20, fontWeight: "800", color: colors.textPrimary, textAlign: "center" },
  body: { fontSize: 13, color: colors.textMuted, textAlign: "center", lineHeight: 19 },
  cityRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  formCard: { gap: spacing.md },
  batchGroup: { gap: 8 },
  label: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  batchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  batchRowActive: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.violetSoft,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  flex1: { flex: 1 },
  batchName: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  batchMeta: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
});
