import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radius } from "@/theme/tokens";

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
    bg: "rgba(255,255,255,0.06)",
    border: "rgba(255,255,255,0.10)",
    text: colors.textSecondary,
  },
  violet: {
    bg: colors.violetSoft,
    border: "rgba(139, 92, 246, 0.35)",
    text: "#C4B5FD",
  },
  cyan: {
    bg: colors.cyanSoft,
    border: "rgba(34, 211, 238, 0.32)",
    text: "#67E8F9",
  },
  emerald: {
    bg: colors.emeraldSoft,
    border: "rgba(16, 185, 129, 0.35)",
    text: "#6EE7B7",
  },
  amber: {
    bg: colors.amberSoft,
    border: "rgba(245, 158, 11, 0.35)",
    text: "#FCD34D",
  },
  rose: {
    bg: colors.roseSoft,
    border: "rgba(244, 63, 94, 0.35)",
    text: "#FDA4AF",
  },
  blue: {
    bg: colors.blueSoft,
    border: "rgba(59, 130, 246, 0.35)",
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
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.1,
  },
});
