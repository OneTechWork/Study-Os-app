import React from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { colors, radius, shadows, spacing } from "@/theme/tokens";

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: "default" | "sub" | "highlight" | "danger" | "emerald";
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  noPadding?: boolean;
}

export function GlassCard({
  children,
  style,
  variant = "default",
  onPress,
  disabled = false,
  accessibilityLabel,
  noPadding = false,
}: GlassCardProps) {
  const variantStyle =
    variant === "sub"
      ? styles.sub
      : variant === "highlight"
        ? styles.highlight
        : variant === "danger"
          ? styles.danger
          : variant === "emerald"
            ? styles.emerald
            : styles.default;

  if (onPress) {
    return (
      <Pressable
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={() => {
          Haptics.selectionAsync().catch(() => undefined);
          onPress();
        }}
        style={({ pressed }) => [
          styles.base,
          !noPadding && styles.padding,
          variantStyle,
          pressed && styles.pressed,
          disabled && styles.disabled,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.base,
        !noPadding && styles.padding,
        variantStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  padding: {
    padding: spacing.lg,
  },
  default: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    ...shadows.card,
  },
  sub: {
    backgroundColor: colors.surfaceSubcard,
    borderColor: colors.borderSubtle,
  },
  highlight: {
    backgroundColor: "rgba(25, 22, 62, 0.90)",
    borderColor: colors.borderStrong,
    ...shadows.glowViolet,
  },
  danger: {
    backgroundColor: "rgba(48, 15, 31, 0.78)",
    borderColor: "rgba(244, 63, 94, 0.35)",
  },
  emerald: {
    backgroundColor: "rgba(9, 38, 36, 0.76)",
    borderColor: "rgba(16, 185, 129, 0.32)",
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.5,
  },
});
