import React from "react";
import {
  Pressable,
  StyleSheet,
  View,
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
import { colors, radius } from "@/theme/tokens";
import { GlassSurface } from "./GlassSurface";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PremiumIconButtonProps {
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  variant?: "frosted" | "obsidian" | "ghost" | "violet";
  dot?: boolean;
  dotColor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function PremiumIconButton({
  icon,
  onPress,
  accessibilityLabel,
  size = 42,
  variant = "obsidian",
  dot = false,
  dotColor = colors.cyan,
  disabled = false,
  style,
}: PremiumIconButtonProps) {
  const { isReducedMotion } = useMotion();
  const press = useSharedValue(0);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: isReducedMotion ? 1 : 1 - press.value * 0.06 }],
    opacity: disabled ? 0.45 : 1 - press.value * 0.12,
  }));

  const inner = (
    <View style={[styles.center, { width: size, height: size }]}>
      {icon}
      {dot ? (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: dotColor,
              top: Math.max(6, size * 0.19),
              right: Math.max(6, size * 0.19),
            },
          ]}
        />
      ) : null}
    </View>
  );

  return (
    <AnimatedPressable
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        press.value = isReducedMotion ? 1 : withSpring(1, motionSpring.tactile);
      }}
      onPressOut={() => {
        press.value = isReducedMotion ? 0 : withSpring(0, motionSpring.tactile);
      }}
      onPress={() => {
        haptic.tick();
        onPress();
      }}
      style={[animStyle, style]}
    >
      {variant === "ghost" ? (
        inner
      ) : variant === "violet" ? (
        <View
          style={[
            styles.violetBtn,
            { width: size, height: size, borderRadius: radius.pill },
          ]}
        >
          {inner}
        </View>
      ) : (
        <GlassSurface
          material={variant === "frosted" ? "frosted" : "obsidian"}
          borderRadius={radius.pill}
          blurIntensity={variant === "frosted" ? 20 : 0}
          style={{ width: size, height: size }}
        >
          {inner}
        </GlassSurface>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  dot: {
    position: "absolute",
    width: 7.5,
    height: 7.5,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.canvas,
  },
  violetBtn: {
    backgroundColor: colors.violetSoft,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
});
