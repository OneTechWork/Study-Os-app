import React, { useEffect } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useMotion } from "@/context/MotionContext";
import { motionDuration, motionEasing } from "@/theme/motion";
import { gradients, radius } from "@/theme/tokens";

interface ProgressBarProps {
  progress: number; // 0..1
  height?: number;
  color?: string;
  gradientColors?: readonly [string, string] | readonly [string, string, string];
  trackColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function ProgressBar({
  progress,
  height = 5,
  color,
  gradientColors = gradients.violetCyan,
  trackColor = "rgba(255, 255, 255, 0.08)",
  style,
}: ProgressBarProps) {
  const { isReducedMotion } = useMotion();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const widthPct = useSharedValue(isReducedMotion ? clamped * 100 : 0);

  useEffect(() => {
    widthPct.value = isReducedMotion
      ? clamped * 100
      : withTiming(clamped * 100, {
          duration: motionDuration.ring * 0.8,
          easing: motionEasing.calm,
        });
  }, [clamped, isReducedMotion, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value}%`,
  }));

  return (
    <View
      style={[
        styles.track,
        { height, backgroundColor: trackColor, borderRadius: radius.pill },
        style,
      ]}
    >
      <Animated.View style={[styles.fillWrap, { height }, fillStyle]}>
        {color ? (
          <View style={[styles.fillSolid, { backgroundColor: color }]} />
        ) : (
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: "100%",
    overflow: "hidden",
  },
  fillWrap: {
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  fillSolid: {
    flex: 1,
  },
});
