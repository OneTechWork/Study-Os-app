import React, { useEffect, useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient as SvgGradient,
  Stop,
} from "react-native-svg";
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useMotion } from "@/context/MotionContext";
import { motionDuration, motionEasing } from "@/theme/motion";
import { colors } from "@/theme/tokens";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface AnimatedRingProps {
  progress: number; // 0..1
  size?: number;
  strokeWidth?: number;
  startColor?: string;
  endColor?: string;
  trackColor?: string;
  showTrackTicks?: boolean;
  /** Faster linear transition for ticking timers (Focus Mode). */
  mode?: "sweep" | "timer";
  children?: React.ReactNode;
}

export function AnimatedRing({
  progress,
  size = 112,
  strokeWidth = 9,
  startColor = colors.violet,
  endColor = colors.cyan,
  trackColor = "rgba(255, 255, 255, 0.08)",
  mode = "sweep",
  children,
}: AnimatedRingProps) {
  const { isReducedMotion } = useMotion();
  const rawId = useId();
  const gradId = `aring-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const center = size / 2;

  const animatedProgress = useSharedValue(isReducedMotion ? clamped : mode === "timer" ? clamped : 0);

  useEffect(() => {
    if (isReducedMotion) {
      animatedProgress.value = clamped;
      return;
    }
    animatedProgress.value = withTiming(clamped, {
      duration: mode === "timer" ? 420 : motionDuration.ring,
      easing: mode === "timer" ? motionEasing.smooth : motionEasing.calm,
    });
  }, [clamped, isReducedMotion, mode, animatedProgress]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.value),
  }));

  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size },
      ]}
    >
      <Svg width={size} height={size}>
        <Defs>
          <SvgGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={startColor} />
            <Stop offset="55%" stopColor="#6366F1" />
            <Stop offset="100%" stopColor={endColor} />
          </SvgGradient>
        </Defs>
        <G rotation="-90" origin={`${center}, ${center}`}>
          <Circle
            cx={center}
            cy={center}
            r={r}
            stroke={trackColor}
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          <AnimatedCircle
            cx={center}
            cy={center}
            r={r}
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            animatedProps={animatedCircleProps}
            fill="transparent"
          />
        </G>
      </Svg>
      {children ? (
        <View style={styles.center} pointerEvents="none">
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  center: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
