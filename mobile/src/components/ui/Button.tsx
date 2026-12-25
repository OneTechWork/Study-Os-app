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
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useMotion } from "@/context/MotionContext";
import { haptic, motionSpring } from "@/theme/motion";
import { colors, gradients, radius, shadows, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "emerald"
  | "liquid";

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  pill?: boolean;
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
  pill = false,
  loading = false,
  disabled = false,
  icon,
  rightIcon,
  fullWidth = false,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const { isReducedMotion } = useMotion();
  const press = useSharedValue(0);
  const isDisabled = disabled || loading;

  const heightStyle =
    size === "sm" ? styles.sm : size === "lg" ? styles.lg : styles.md;
  const textSizeStyle =
    size === "sm" ? styles.textSm : size === "lg" ? styles.textLg : styles.textMd;
  const borderRadius = pill ? radius.pill : size === "sm" ? radius.sm : radius.md;

  const textColor =
    variant === "secondary"
      ? colors.textPrimary
      : variant === "outline"
        ? colors.violetSoftText
        : variant === "ghost"
          ? colors.textSecondary
          : "#FFFFFF";

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: isReducedMotion ? 1 : 1 - press.value * 0.025 }],
    opacity: isDisabled ? 0.46 : 1 - press.value * 0.08,
  }));

  const handlePress = () => {
    if (isDisabled) return;
    if (variant === "danger" || variant === "primary" || variant === "liquid") {
      haptic.press();
    } else {
      haptic.tap();
    }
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

  const isGradient =
    variant === "primary" ||
    variant === "liquid" ||
    variant === "danger" ||
    variant === "emerald";

  if (isGradient) {
    const gradColors =
      variant === "danger"
        ? gradients.roseAccent
        : variant === "emerald"
          ? gradients.emeraldAccent
          : variant === "liquid"
            ? gradients.cyanViolet
            : gradients.primaryButton;
    return (
      <AnimatedPressable
        disabled={isDisabled}
        onPressIn={() => {
          press.value = isReducedMotion ? 1 : withSpring(1, motionSpring.tactile);
        }}
        onPressOut={() => {
          press.value = isReducedMotion ? 0 : withSpring(0, motionSpring.tactile);
        }}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        style={[
          fullWidth && styles.fullWidth,
          { borderRadius },
          styles.gradientWrap,
          (variant === "primary" || variant === "liquid") && shadows.glowViolet,
          animStyle,
          style,
        ]}
      >
        <LinearGradient
          colors={gradColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.base, heightStyle, { borderRadius }]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[
              "rgba(255,255,255,0.04)",
              "rgba(255,255,255,0.28)",
              "rgba(255,255,255,0.04)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.topSpecular}
          />
          {content}
        </LinearGradient>
      </AnimatedPressable>
    );
  }

  return (
    <AnimatedPressable
      disabled={isDisabled}
      onPressIn={() => {
        press.value = isReducedMotion ? 1 : withSpring(1, motionSpring.tactile);
      }}
      onPressOut={() => {
        press.value = isReducedMotion ? 0 : withSpring(0, motionSpring.tactile);
      }}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={[
        fullWidth && styles.fullWidth,
        styles.base,
        heightStyle,
        { borderRadius },
        variant === "secondary" && styles.secondary,
        variant === "outline" && styles.outline,
        variant === "ghost" && styles.ghost,
        animStyle,
        style,
      ]}
    >
      {variant === "secondary" ? (
        <LinearGradient
          pointerEvents="none"
          colors={gradients.specularRim}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.topSpecular}
        />
      ) : null}
      {content}
    </AnimatedPressable>
  );
}

export function PrimaryButton(props: Omit<ButtonProps, "variant">) {
  return <Button {...props} variant="primary" />;
}

export function SecondaryButton(props: Omit<ButtonProps, "variant">) {
  return <Button {...props} variant="secondary" />;
}

const styles = StyleSheet.create({
  fullWidth: {
    width: "100%",
  },
  gradientWrap: {
    overflow: "hidden",
  },
  base: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    overflow: "hidden",
    position: "relative",
  },
  topSpecular: {
    position: "absolute",
    top: 0,
    left: 16,
    right: 16,
    height: 1,
  },
  sm: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
  },
  md: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  lg: {
    minHeight: 54,
    paddingHorizontal: spacing.xl,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  textBase: {
    letterSpacing: -0.1,
  },
  textSm: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13,
  },
  textMd: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
  },
  textLg: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
  },
  secondary: {
    backgroundColor: "rgba(255, 255, 255, 0.065)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.11)",
  },
  outline: {
    backgroundColor: colors.violetSofter,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  ghost: {
    backgroundColor: "transparent",
  },
});
