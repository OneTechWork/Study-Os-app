import React, { useEffect } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useMotion } from "@/context/MotionContext";
import { motionDuration, motionEasing } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";

interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({
  width = "100%",
  height = 14,
  borderRadius = radius.sm,
  style,
}: SkeletonProps) {
  const { isReducedMotion } = useMotion();
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    if (isReducedMotion) {
      cancelAnimation(pulse);
      pulse.value = 0.5;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.85, {
          duration: motionDuration.shimmer / 2,
          easing: motionEasing.smooth,
        }),
        withTiming(0.38, {
          duration: motionDuration.shimmer / 2,
          easing: motionEasing.smooth,
        }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [isReducedMotion, pulse]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <Animated.View
      style={[
        styles.block,
        { width, height, borderRadius },
        animStyle,
        style,
      ]}
    />
  );
}

export function SkeletonRow({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.row, style]}>
      <Skeleton width={22} height={22} borderRadius={11} />
      <View style={styles.rowText}>
        <Skeleton width="68%" height={14} borderRadius={7} />
        <Skeleton width="42%" height={11} borderRadius={6} />
      </View>
      <Skeleton width={46} height={20} borderRadius={10} />
    </View>
  );
}

export function SkeletonHero({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.hero, style]}>
      <View style={styles.heroTop}>
        <View style={styles.heroLeft}>
          <Skeleton width={92} height={11} borderRadius={6} />
          <Skeleton width={136} height={32} borderRadius={10} />
          <Skeleton width={118} height={12} borderRadius={6} />
        </View>
        <Skeleton width={104} height={104} borderRadius={52} />
      </View>
      <View style={styles.heroActions}>
        <Skeleton width="48%" height={46} borderRadius={23} />
        <Skeleton width="48%" height={46} borderRadius={23} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  rowText: {
    flex: 1,
    gap: 7,
  },
  hero: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceObsidian,
    gap: spacing.lg,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  heroLeft: {
    flex: 1,
    gap: 10,
  },
  heroActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
});
