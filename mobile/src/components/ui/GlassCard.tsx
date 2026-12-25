import React from "react";
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useMotion } from "@/context/MotionContext";
import { haptic, motionSpring } from "@/theme/motion";
import { radius, spacing } from "@/theme/tokens";
import { GlassSurface, type GlassMaterial } from "./GlassSurface";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type LegacyVariant = "default" | "sub" | "highlight" | "danger" | "emerald";

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: LegacyVariant;
  material?: GlassMaterial;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  noPadding?: boolean;
  borderRadius?: number;
  blurIntensity?: number;
}

function resolveMaterial(
  variant?: LegacyVariant,
  material?: GlassMaterial,
): GlassMaterial {
  if (material) return material;
  switch (variant) {
    case "sub":
      return "obsidian";
    case "highlight":
      return "aurora";
    case "danger":
      return "danger";
    case "emerald":
      return "emerald";
    default:
      return "obsidian";
  }
}

export function GlassCard({
  children,
  style,
  variant = "default",
  material,
  onPress,
  disabled = false,
  accessibilityLabel,
  noPadding = false,
  borderRadius = radius.lg,
  blurIntensity,
}: GlassCardProps) {
  const { isReducedMotion } = useMotion();
  const pressed = useSharedValue(0);
  const resolvedMaterial = resolveMaterial(variant, material);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: isReducedMotion ? 1 : 1 - pressed.value * 0.02,
      },
    ],
    opacity: 1 - pressed.value * 0.08,
  }));

  const surface = (
    <GlassSurface
      material={resolvedMaterial}
      borderRadius={borderRadius}
      blurIntensity={blurIntensity}
      style={[
        !noPadding && styles.padding,
        disabled && styles.disabled,
        !onPress && style,
      ]}
    >
      {children}
    </GlassSurface>
  );

  if (!onPress) {
    return surface;
  }

  return (
    <AnimatedPressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        pressed.value = isReducedMotion
          ? 1
          : withSpring(1, motionSpring.tactile);
      }}
      onPressOut={() => {
        pressed.value = isReducedMotion
          ? 0
          : withSpring(0, motionSpring.tactile);
      }}
      onPress={() => {
        haptic.tick();
        onPress();
      }}
      style={[animatedStyle, style]}
    >
      {surface}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  padding: {
    padding: spacing.lg,
  },
  disabled: {
    opacity: 0.48,
  },
});
