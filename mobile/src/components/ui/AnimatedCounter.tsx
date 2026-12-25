import React, { useEffect, useRef, useState } from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";
import { useMotion } from "@/context/MotionContext";
import { motionDuration } from "@/theme/motion";

interface AnimatedCounterProps {
  value: number;
  formatter?: (val: number) => string;
  duration?: number;
  style?: StyleProp<TextStyle>;
  maxFontSizeMultiplier?: number;
}

/**
 * Calm tabular numeric counter roll for KPIs, minutes, streaks, and percentages.
 * Falls back immediately to the target value when reduced motion is enabled.
 */
export function AnimatedCounter({
  value,
  formatter = (v) => String(Math.round(v)),
  duration = motionDuration.counter,
  style,
  maxFontSizeMultiplier = 1.2,
}: AnimatedCounterProps) {
  const { isReducedMotion } = useMotion();
  const safeValue = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState(isReducedMotion ? safeValue : 0);
  const currentRef = useRef(isReducedMotion ? safeValue : 0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (isReducedMotion) {
      currentRef.current = safeValue;
      setDisplay(safeValue);
      return;
    }

    const from = currentRef.current;
    const to = safeValue;
    if (Math.abs(to - from) < 0.01) {
      currentRef.current = to;
      setDisplay(to);
      return;
    }

    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out matching motionEasing.calm feel
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (to - from) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
        setDisplay(to);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [safeValue, duration, isReducedMotion]);

  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[{ fontVariant: ["tabular-nums"] }, style]}
    >
      {formatter(display)}
    </Text>
  );
}
