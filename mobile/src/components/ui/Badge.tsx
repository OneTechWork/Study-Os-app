import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Radio } from "lucide-react-native";
import { colors, radius } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

type BadgeVariant =
  | "neutral"
  | "violet"
  | "cyan"
  | "emerald"
  | "amber"
  | "rose"
  | "blue";

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  dotColor?: string;
  style?: StyleProp<ViewStyle>;
}

const VARIANT_MAP: Record<
  BadgeVariant,
  { bg: string; border: string; text: string }
> = {
  neutral: {
    bg: "rgba(255,255,255,0.055)",
    border: "rgba(255,255,255,0.09)",
    text: colors.textSecondary,
  },
  violet: {
    bg: colors.violetSoft,
    border: "rgba(139, 92, 246, 0.30)",
    text: colors.violetSoftText,
  },
  cyan: {
    bg: colors.cyanSoft,
    border: "rgba(103, 232, 249, 0.28)",
    text: colors.cyan,
  },
  emerald: {
    bg: colors.emeraldSoft,
    border: "rgba(16, 185, 129, 0.30)",
    text: "#6EE7B7",
  },
  amber: {
    bg: colors.amberSoft,
    border: "rgba(245, 158, 11, 0.30)",
    text: "#FCD34D",
  },
  rose: {
    bg: colors.roseSoft,
    border: "rgba(244, 63, 94, 0.30)",
    text: "#FDA4AF",
  },
  blue: {
    bg: colors.blueSoft,
    border: "rgba(59, 130, 246, 0.30)",
    text: "#93C5FD",
  },
};

export function Badge({
  label,
  variant = "neutral",
  icon,
  dotColor,
  style,
}: BadgeProps) {
  const palette = VARIANT_MAP[variant];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      {icon}
      <Text numberOfLines={1} style={[styles.label, { color: palette.text }]}>
        {label}
      </Text>
    </View>
  );
}

/**
 * Dedicated Coaching Sync identity badge used across Tasks, Timetable,
 * Exams, Notifications, and Profile whenever an item comes from a linked institute.
 */
export function SyncBadge({
  instituteName,
  label,
  compact = false,
  style,
}: {
  instituteName?: string | null;
  label?: string;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const text = label ?? (instituteName ? instituteName : "Synced");
  return (
    <View
      style={[styles.syncBadge, compact && styles.syncCompact, style]}
      accessibilityLabel={`Institute synced: ${text}`}
    >
      <Radio size={compact ? 10 : 11} color={colors.cyan} strokeWidth={2.3} />
      <Text numberOfLines={1} style={[styles.syncLabel, compact && styles.syncLabelCompact]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  dot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  label: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11,
    letterSpacing: 0.1,
  },
  syncBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4.5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.cyanSofter,
    borderWidth: 1,
    borderColor: "rgba(103, 232, 249, 0.24)",
  },
  syncCompact: {
    paddingHorizontal: 6.5,
    paddingVertical: 2,
    gap: 3.5,
  },
  syncLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10.5,
    color: colors.cyan,
    letterSpacing: 0.2,
    maxWidth: 150,
  },
  syncLabelCompact: {
    fontSize: 10,
    maxWidth: 120,
  },
});
