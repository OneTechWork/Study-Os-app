import React, { createContext, useContext, useEffect, useRef, type ComponentRef } from "react";
import {
  AppState,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurTargetView } from "expo-blur";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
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
import { colors, gradients } from "@/theme/tokens";

export type AuroraIntensity = "default" | "auth" | "focus" | "subtle";
export type BlurTargetRef = React.RefObject<ComponentRef<typeof View> | null>;

const BlurTargetContext = createContext<BlurTargetRef | null>(null);

export function useBlurTarget() {
  return useContext(BlurTargetContext);
}

interface AuroraBackdropProps {
  children: React.ReactNode;
  intensity?: AuroraIntensity;
  /** Gently breathes the aurora glow (used when Focus timer is actively running). */
  breathing?: boolean;
  /** Enables BlurTargetView wrapper for real Android frosted glass overlays. */
  provideBlurTarget?: boolean;
}

const INTENSITY_CONFIG: Record<
  AuroraIntensity,
  { violetOpacity: number; cyanOpacity: number; lowerOpacity: number; bg: readonly [string, string, string] }
> = {
  default: {
    violetOpacity: 0.16,
    cyanOpacity: 0.095,
    lowerOpacity: 0.055,
    bg: gradients.auroraBg,
  },
  auth: {
    violetOpacity: 0.22,
    cyanOpacity: 0.12,
    lowerOpacity: 0.05,
    bg: gradients.auroraBg,
  },
  focus: {
    violetOpacity: 0.13,
    cyanOpacity: 0.09,
    lowerOpacity: 0.04,
    bg: gradients.focusBg,
  },
  subtle: {
    violetOpacity: 0.09,
    cyanOpacity: 0.05,
    lowerOpacity: 0.025,
    bg: gradients.auroraBg,
  },
};

export function AuroraBackdrop({
  children,
  intensity = "default",
  breathing = false,
  provideBlurTarget = false,
}: AuroraBackdropProps) {
  const { isReducedMotion } = useMotion();
  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const cfg = INTENSITY_CONFIG[intensity];

  const driftX = useSharedValue(0);
  const driftY = useSharedValue(0);
  const breath = useSharedValue(1);

  useEffect(() => {
    const startAmbient = () => {
      if (isReducedMotion || intensity === "subtle") {
        cancelAnimation(driftX);
        cancelAnimation(driftY);
        cancelAnimation(breath);
        driftX.value = 0;
        driftY.value = 0;
        breath.value = 1;
        return;
      }

      if (breathing) {
        cancelAnimation(driftX);
        cancelAnimation(driftY);
        driftX.value = withTiming(0, { duration: 600 });
        driftY.value = withTiming(0, { duration: 600 });
        breath.value = withRepeat(
          withSequence(
            withTiming(1.18, {
              duration: motionDuration.focusBreath / 2,
              easing: motionEasing.smooth,
            }),
            withTiming(0.86, {
              duration: motionDuration.focusBreath / 2,
              easing: motionEasing.smooth,
            }),
          ),
          -1,
          false,
        );
      } else {
        cancelAnimation(breath);
        breath.value = withTiming(1, { duration: 500 });
        driftX.value = withRepeat(
          withSequence(
            withTiming(18, {
              duration: motionDuration.auroraDrift,
              easing: motionEasing.smooth,
            }),
            withTiming(-12, {
              duration: motionDuration.auroraDrift,
              easing: motionEasing.smooth,
            }),
          ),
          -1,
          false,
        );
        driftY.value = withRepeat(
          withSequence(
            withTiming(14, {
              duration: motionDuration.auroraDrift * 0.82,
              easing: motionEasing.smooth,
            }),
            withTiming(-8, {
              duration: motionDuration.auroraDrift * 0.82,
              easing: motionEasing.smooth,
            }),
          ),
          -1,
          false,
        );
      }
    };

    startAmbient();

    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        cancelAnimation(driftX);
        cancelAnimation(driftY);
        cancelAnimation(breath);
      } else {
        startAmbient();
      }
    });

    return () => {
      sub.remove();
      cancelAnimation(driftX);
      cancelAnimation(driftY);
      cancelAnimation(breath);
    };
  }, [isReducedMotion, intensity, breathing, driftX, driftY, breath]);

  const animatedVioletStyle = useAnimatedStyle(() => ({
    opacity: breath.value,
    transform: [
      { translateX: driftX.value },
      { translateY: driftY.value },
      { scale: 0.96 + breath.value * 0.04 },
    ],
  }));

  const animatedCyanStyle = useAnimatedStyle(() => ({
    opacity: 0.92 + (breath.value - 1) * 0.4,
    transform: [
      { translateX: -driftX.value * 0.7 },
      { translateY: driftY.value * 0.5 },
    ],
  }));

  const auroraFields = (
    <>
      <LinearGradient
        colors={cfg.bg}
        locations={[0, 0.52, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Diffused Royal Violet atmospheric field */}
      <Animated.View
        pointerEvents="none"
        style={[styles.violetField, animatedVioletStyle]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 400 400">
          <Defs>
            <RadialGradient id="auroraViolet" cx="30%" cy="22%" r="65%">
              <Stop
                offset="0%"
                stopColor={colors.violet}
                stopOpacity={cfg.violetOpacity}
              />
              <Stop
                offset="48%"
                stopColor="#4C1D95"
                stopOpacity={cfg.violetOpacity * 0.35}
              />
              <Stop offset="100%" stopColor={colors.canvas} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="400" fill="url(#auroraViolet)" />
        </Svg>
      </Animated.View>

      {/* Diffused Ice Cyan atmospheric mist */}
      <Animated.View
        pointerEvents="none"
        style={[styles.cyanField, animatedCyanStyle]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 400 400">
          <Defs>
            <RadialGradient id="auroraCyan" cx="78%" cy="32%" r="60%">
              <Stop
                offset="0%"
                stopColor={colors.cyan}
                stopOpacity={cfg.cyanOpacity}
              />
              <Stop
                offset="50%"
                stopColor="#0E7490"
                stopOpacity={cfg.cyanOpacity * 0.25}
              />
              <Stop offset="100%" stopColor={colors.canvas} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="400" fill="url(#auroraCyan)" />
        </Svg>
      </Animated.View>

      {/* Quiet bottom ambient balance */}
      <View pointerEvents="none" style={styles.lowerField}>
        <Svg width="100%" height="100%" viewBox="0 0 400 320">
          <Defs>
            <RadialGradient id="auroraLower" cx="50%" cy="90%" r="65%">
              <Stop
                offset="0%"
                stopColor="#6366F1"
                stopOpacity={cfg.lowerOpacity}
              />
              <Stop offset="100%" stopColor={colors.canvas} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="320" fill="url(#auroraLower)" />
        </Svg>
      </View>
    </>
  );

  if (provideBlurTarget && Platform.OS === "android") {
    return (
      <BlurTargetContext.Provider value={blurTargetRef}>
        <View style={styles.root}>
          <BlurTargetView ref={blurTargetRef} style={StyleSheet.absoluteFill}>
            {auroraFields}
          </BlurTargetView>
          {children}
        </View>
      </BlurTargetContext.Provider>
    );
  }

  return (
    <BlurTargetContext.Provider value={null}>
      <View style={styles.root}>
        {auroraFields}
        {children}
      </View>
    </BlurTargetContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.canvas,
    overflow: "hidden",
  },
  violetField: {
    position: "absolute",
    top: -120,
    left: -110,
    width: 460,
    height: 460,
  },
  cyanField: {
    position: "absolute",
    top: -40,
    right: -130,
    width: 420,
    height: 420,
  },
  lowerField: {
    position: "absolute",
    bottom: -90,
    left: -40,
    right: -40,
    height: 320,
  },
});
