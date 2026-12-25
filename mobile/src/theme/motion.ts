import * as Haptics from "expo-haptics";
import { Easing, FadeIn, FadeInDown } from "react-native-reanimated";

/**
 * StudyOS Unified Motion & Haptic Grammar
 * Calm, physical, UI-thread animations — zero rubbery bounce.
 */

export const motionEasing = {
  calm: Easing.bezier(0.22, 1, 0.36, 1),
  smooth: Easing.bezier(0.25, 0.1, 0.25, 1),
  exit: Easing.bezier(0.4, 0, 1, 1),
} as const;

export const motionSpring = {
  tactile: {
    damping: 24,
    stiffness: 340,
    mass: 0.7,
  },
  mercury: {
    damping: 26,
    stiffness: 250,
    mass: 0.85,
  },
  sheet: {
    damping: 29,
    stiffness: 280,
    mass: 0.95,
  },
  gentle: {
    damping: 22,
    stiffness: 180,
    mass: 1,
  },
} as const;

export const motionDuration = {
  instant: 120,
  fast: 200,
  base: 320,
  entrance: 420,
  ring: 720,
  counter: 480,
  shimmer: 1350,
  focusBreath: 5800,
  auroraDrift: 22000,
} as const;

/**
 * Returns subtle entrance layout animation capped to first 5 elements so
 * tall screens never lag or feel noisy.
 */
export function enterSection(index: number, reduced = false) {
  if (reduced) {
    return FadeIn.duration(150);
  }
  const capped = Math.min(Math.max(index, 0), 5);
  return FadeInDown.duration(motionDuration.entrance)
    .delay(capped * 42)
    .easing(motionEasing.calm);
}

/**
 * Selective semantic haptic helpers — fail silently on devices without motors.
 */
export const haptic = {
  tick: () => {
    Haptics.selectionAsync().catch(() => undefined);
  },
  tap: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  },
  press: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  },
  success: () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
  },
  warning: () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => undefined,
    );
  },
  error: () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
      () => undefined,
    );
  },
} as const;
