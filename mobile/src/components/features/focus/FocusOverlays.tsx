import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  ShieldAlert,
} from "lucide-react-native";
import type { StudySubject } from "@/types";
import {
  AnimatedRing,
  AuroraBackdrop,
  Badge,
  BottomSheet,
  Chip,
  GlassInput,
  GlassSurface,
  PrimaryButton,
} from "@/components/ui";
import { formatClockMMSS } from "@/lib/date-utils";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

const HOLD_EXIT_MS = 3000;

export function StrictLockdownModal({
  visible,
  activeSubjectName,
  goalNote,
  progress,
  remainingSeconds,
  strikes,
  holdProgress,
  onRequestClose,
  onBeginHoldExit,
  onCancelHoldExit,
}: {
  visible: boolean;
  activeSubjectName: string;
  goalNote: string;
  progress: number;
  remainingSeconds: number;
  strikes: number;
  holdProgress: number;
  onRequestClose: () => void;
  onBeginHoldExit: () => void;
  onCancelHoldExit: () => void;
}) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onRequestClose}
    >
      <AuroraBackdrop intensity="focus" breathing>
        <View style={styles.lockOverlay}>
          <Badge
            label="STRICT LOCKDOWN"
            variant="violet"
            icon={<ShieldAlert size={12} color={colors.violetBright} />}
          />
          <View style={styles.lockTitleWrap}>
            <Text style={styles.lockSubject}>{activeSubjectName}</Text>
            {goalNote.trim() ? (
              <Text style={styles.lockGoal} numberOfLines={2}>
                {goalNote.trim()}
              </Text>
            ) : null}
          </View>

          <View style={styles.lockRingWrap}>
            <AnimatedRing
              progress={progress}
              size={252}
              strokeWidth={12}
              mode="timer"
              startColor={colors.violet}
              endColor={colors.cyan}
            >
              <Text maxFontSizeMultiplier={1.1} style={styles.lockClock}>
                {formatClockMMSS(remainingSeconds)}
              </Text>
              <Text style={styles.lockClockSub}>Stay locked in</Text>
            </AnimatedRing>
          </View>

          <View
            style={[
              styles.strikePill,
              strikes > 0 ? styles.strikeBad : styles.strikeGood,
            ]}
          >
            <AlertTriangle
              size={13}
              color={strikes > 0 ? colors.roseBright : colors.emeraldBright}
            />
            <Text
              style={[
                styles.strikeText,
                { color: strikes > 0 ? colors.roseBright : colors.emeraldBright },
              ]}
            >
              {strikes === 0
                ? "Zero distractions"
                : `${strikes} distraction strike${strikes === 1 ? "" : "s"}`}
            </Text>
          </View>

          <Pressable
            onPressIn={onBeginHoldExit}
            onPressOut={onCancelHoldExit}
            accessibilityRole="button"
            accessibilityLabel="Hold for 3 seconds to quit focus session"
            style={styles.holdBtn}
          >
            <View
              style={[
                styles.holdFill,
                { width: `${Math.round(holdProgress * 100)}%` },
              ]}
            />
            <Text style={styles.holdText}>
              {holdProgress > 0
                ? `Keep holding… ${Math.ceil(((1 - holdProgress) * HOLD_EXIT_MS) / 1000)}s`
                : "Hold 3s to Quit Session"}
            </Text>
          </Pressable>

          <Text style={styles.lockHint}>
            Leaving StudyOS logs a strike. Partial minutes (≥ 1m) save automatically.
          </Text>
        </View>
      </AuroraBackdrop>
    </Modal>
  );
}

export function FocusAlarmModal({
  visible,
  isBreak,
  plannedSeconds,
  activeSubjectName,
  onStop,
}: {
  visible: boolean;
  isBreak: boolean;
  plannedSeconds: number;
  activeSubjectName: string;
  onStop: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onStop}
    >
      <View style={styles.alarmRoot}>
        <GlassSurface
          material="aurora"
          borderRadius={radius.xxl}
          blurIntensity={0}
          contentStyle={styles.alarmCard}
        >
          <View style={styles.alarmOrb}>
            <BellRing size={30} color={colors.cyan} />
          </View>
          <Text style={styles.alarmOverline}>
            {isBreak ? "RECOVERY DONE" : "SESSION COMPLETE"}
          </Text>
          <Text style={styles.alarmTitle}>
            {isBreak ? "Ready to refocus?" : "Well done."}
          </Text>
          <Text style={styles.alarmSub}>
            {isBreak
              ? "Your break is complete. Dive back into your next study block whenever you're ready."
              : `${Math.round(plannedSeconds / 60)} min of ${activeSubjectName} logged straight to your streak.`}
          </Text>
          <PrimaryButton
            title="Stop Alarm"
            pill
            size="lg"
            icon={<CheckCircle2 size={18} color="#FFFFFF" />}
            onPress={onStop}
            fullWidth
          />
        </GlassSurface>
      </View>
    </Modal>
  );
}

export function FocusManualLogSheet({
  visible,
  onClose,
  manualMinutes,
  onChangeMinutes,
  manualSubjectId,
  onSelectSubject,
  subjects,
  saving,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  manualMinutes: string;
  onChangeMinutes: (v: string) => void;
  manualSubjectId: string | null;
  onSelectSubject: (id: string | null) => void;
  subjects: StudySubject[];
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Log Offline Study"
      subtitle="Counts toward streaks, weekly goals & heatmaps"
      footer={
        <PrimaryButton
          title="Save Study Log"
          pill
          onPress={onSave}
          loading={saving}
          size="lg"
          fullWidth
        />
      }
    >
      <GlassInput
        label="Duration (Minutes, 1–600)"
        value={manualMinutes}
        onChangeText={onChangeMinutes}
        keyboardType="number-pad"
        leftIcon={<Clock size={16} color={colors.cyan} />}
      />
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Subject</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <Chip
            label="General Study"
            selected={manualSubjectId === null}
            onPress={() => onSelectSubject(null)}
          />
          {subjects.map((sub) => (
            <Chip
              key={sub.id}
              label={sub.name}
              dotColor={SUBJECT_PALETTES[sub.color].hex}
              selected={manualSubjectId === sub.id}
              onPress={() => onSelectSubject(sub.id)}
            />
          ))}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  lockOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    gap: 20,
  },
  lockTitleWrap: {
    alignItems: "center",
    gap: 4,
  },
  lockSubject: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 24,
    color: colors.textPrimary,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  lockGoal: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textSecondary,
    textAlign: "center",
    maxWidth: 280,
  },
  lockRingWrap: {
    marginVertical: 10,
  },
  lockClock: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 48,
    lineHeight: 54,
    color: colors.textPrimary,
    letterSpacing: -1.6,
    fontVariant: ["tabular-nums"],
  },
  lockClockSub: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  strikePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  strikeGood: {
    backgroundColor: colors.emeraldSoft,
    borderColor: "rgba(16, 185, 129, 0.28)",
  },
  strikeBad: {
    backgroundColor: colors.roseSoft,
    borderColor: "rgba(244, 63, 94, 0.30)",
  },
  strikeText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12,
  },
  holdBtn: {
    width: "100%",
    maxWidth: 276,
    height: 54,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.40)",
    backgroundColor: "rgba(244, 63, 94, 0.11)",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  holdFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(244, 63, 94, 0.48)",
  },
  holdText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
    color: "#FFFFFF",
  },
  lockHint: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textSubtle,
    textAlign: "center",
    maxWidth: 264,
    lineHeight: 16,
  },
  alarmRoot: {
    flex: 1,
    backgroundColor: colors.overlayHeavy,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  alarmCard: {
    width: "100%",
    maxWidth: 344,
    alignItems: "center",
    gap: 12,
    padding: spacing.xxl,
  },
  alarmOrb: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: colors.borderCyan,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  alarmOverline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10.5,
    color: colors.cyan,
    letterSpacing: 1.4,
  },
  alarmTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 24,
    color: colors.textPrimary,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  alarmSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 6,
  },
  fieldGroup: { gap: 8 },
  fieldLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  chipsScroll: { gap: 8, paddingVertical: 2 },
});
