import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { colors, gradients, radius, shadows, spacing } from "@/theme/tokens";

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "emerald";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  rightIcon,
  fullWidth = false,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const heightStyle =
    size === "sm" ? styles.sm : size === "lg" ? styles.lg : styles.md;
  const textSizeStyle =
    size === "sm" ? styles.textSm : size === "lg" ? styles.textLg : styles.textMd;

  const textColor =
    variant === "secondary"
      ? colors.textPrimary
      : variant === "outline"
        ? colors.violetBright
        : variant === "ghost"
          ? colors.textSecondary
          : colors.textPrimary;

  const handlePress = () => {
    if (isDisabled) return;
    Haptics.impactAsync(
      variant === "danger"
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light,
    ).catch(() => undefined);
    onPress();
  };

  const content = (
    <View style={styles.content}>
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon}
          <Text
            numberOfLines={1}
            style={[styles.textBase, textSizeStyle, { color: textColor }]}
          >
            {title}
          </Text>
          {rightIcon}
        </>
      )}
    </View>
  );

  if (variant === "primary" || variant === "danger" || variant === "emerald") {
    const gradColors =
      variant === "danger"
        ? gradients.roseAccent
        : variant === "emerald"
          ? gradients.emeraldAccent
          : gradients.primaryButton;
    return (
      <Pressable
        disabled={isDisabled}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        style={({ pressed }) => [
          fullWidth && styles.fullWidth,
          styles.gradientWrap,
          variant === "primary" && shadows.glowViolet,
          pressed && !isDisabled && styles.pressed,
          isDisabled && styles.disabled,
          style,
        ]}
      >
        <LinearGradient
          colors={gradColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.base, heightStyle]}
        >
          {content}
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      disabled={isDisabled}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [
        fullWidth && styles.fullWidth,
        styles.base,
        heightStyle,
        variant === "secondary" && styles.secondary,
        variant === "outline" && styles.outline,
        variant === "ghost" && styles.ghost,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fullWidth: {
    width: "100%",
  },
  gradientWrap: {
    borderRadius: radius.md,
    overflow: "hidden",
  },
  base: {
    borderRadius: radius.md,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
  sm: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
  },
  md: {
    minHeight: 46,
    paddingHorizontal: spacing.lg,
  },
  lg: {
    minHeight: 52,
    paddingHorizontal: spacing.xl,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  textBase: {
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  textSm: {
    fontSize: 13,
  },
  textMd: {
    fontSize: 14,
  },
  textLg: {
    fontSize: 15,
    fontWeight: "700",
  },
  secondary: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  outline: {
    backgroundColor: colors.violetSoft,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  ghost: {
    backgroundColor: "transparent",
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.48,
  },
});
