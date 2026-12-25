import React, { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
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

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface SegmentedRailProps<T extends string> {
  options: ReadonlyArray<SegmentOption<T>>;
  value: T;
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
}

const TRACK_PADDING = 4;

export function SegmentedRail<T extends string>({
  options,
  value,
  onChange,
  style,
}: SegmentedRailProps<T>) {
  const { isReducedMotion } = useMotion();
  const [trackWidth, setTrackWidth] = useState(0);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const segWidth =
    trackWidth > 0 && options.length > 0
      ? (trackWidth - TRACK_PADDING * 2) / options.length
      : 0;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (segWidth <= 0) return;
    const target = selectedIndex * segWidth;
    translateX.value = isReducedMotion
      ? target
      : withSpring(target, motionSpring.mercury);
  }, [selectedIndex, segWidth, isReducedMotion, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  return (
    <View onLayout={onLayout} style={[styles.track, style]}>
      {segWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            { width: segWidth },
            indicatorStyle,
          ]}
        />
      ) : null}

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={opt.label}
            onPress={() => {
              if (!active) {
                haptic.tick();
                onChange(opt.value);
              }
            }}
            style={styles.segment}
          >
            <Text
              numberOfLines={1}
              style={[styles.label, active && styles.labelActive]}
            >
              {opt.label}
            </Text>
            {typeof opt.count === "number" && opt.count > 0 ? (
              <Text style={[styles.count, active && styles.countActive]}>
                {opt.count}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(12, 18, 34, 0.80)",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    padding: TRACK_PADDING,
    position: "relative",
    minHeight: 44,
  },
  indicator: {
    position: "absolute",
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    borderRadius: radius.pill,
    backgroundColor: "rgba(139, 92, 246, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.34)",
  },
  segment: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
    zIndex: 1,
  },
  label: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textMuted,
  },
  labelActive: {
    fontFamily: FONT_FAMILY.semiBold,
    color: colors.textPrimary,
  },
  count: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10.5,
    color: colors.textSubtle,
    fontVariant: ["tabular-nums"],
  },
  countActive: {
    color: colors.cyan,
  },
});
