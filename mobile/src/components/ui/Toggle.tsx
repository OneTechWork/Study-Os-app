import React, { useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useMotion } from "@/context/MotionContext";
import { haptic, motionSpring } from "@/theme/motion";
import { colors, radius } from "@/theme/tokens";

interface ToggleProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accentColor?: string;
}

const TRACK_WIDTH = 48;
const TRACK_HEIGHT = 28;
const THUMB_SIZE = 22;
const TRAVEL = TRACK_WIDTH - THUMB_SIZE - 6;

export function Toggle({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
  accentColor = colors.violet,
}: ToggleProps) {
  const { isReducedMotion } = useMotion();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = isReducedMotion
      ? value
        ? 1
        : 0
      : withSpring(value ? 1 : 0, motionSpring.tactile);
  }, [value, isReducedMotion, progress]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ["rgba(255, 255, 255, 0.09)", accentColor],
    ),
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      ["rgba(255, 255, 255, 0.12)", "rgba(255, 255, 255, 0.24)"],
    ),
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * TRAVEL }],
  }));

  return (
    <Pressable
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        if (disabled) return;
        haptic.tick();
        onValueChange(!value);
      }}
      style={disabled ? styles.disabled : undefined}
    >
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: radius.pill,
    borderWidth: 1,
    padding: 2,
    justifyContent: "center",
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
    elevation: 2,
  },
  disabled: {
    opacity: 0.45,
  },
});
