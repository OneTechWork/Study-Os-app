import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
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
import { FONT_FAMILY } from "@/theme/typography";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  dotColor?: string;
  badgeCount?: number;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Chip({
  label,
  selected = false,
  onPress,
  dotColor,
  badgeCount,
  icon,
  style,
  accessibilityLabel,
}: ChipProps) {
  const { isReducedMotion } = useMotion();
  const press = useSharedValue(0);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: isReducedMotion ? 1 : 1 - press.value * 0.04 }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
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
      style={[
        styles.chip,
        selected && styles.selected,
        animStyle,
        style,
      ]}
    >
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      {icon}
      <Text style={[styles.label, selected && styles.labelSelected]}>
        {label}
      </Text>
      {typeof badgeCount === "number" && badgeCount > 0 ? (
        <View style={[styles.countPill, selected && styles.countPillSelected]}>
          <Text style={[styles.countText, selected && styles.countTextSelected]}>
            {badgeCount}
          </Text>
        </View>
      ) : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(14, 20, 36, 0.72)",
  },
  selected: {
    borderColor: colors.borderStrong,
    backgroundColor: "rgba(139, 92, 246, 0.16)",
  },
  dot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 4,
  },
  label: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    color: colors.textMuted,
  },
  labelSelected: {
    fontFamily: FONT_FAMILY.semiBold,
    color: colors.textPrimary,
  },
  countPill: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  countPillSelected: {
    backgroundColor: colors.violet,
  },
  countText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10,
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  countTextSelected: {
    color: "#FFFFFF",
  },
});
