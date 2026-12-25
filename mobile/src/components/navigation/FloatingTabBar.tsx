import React, { useEffect, useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import type { Tabs } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  CalendarDays,
  CheckSquare,
  Flame,
  Home,
  LayoutGrid,
} from "lucide-react-native";
import { useMotion } from "@/context/MotionContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { haptic, motionEasing, motionSpring } from "@/theme/motion";
import { colors, gradients, radius, shadows } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

type CustomTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const TAB_META: Record<
  string,
  {
    label: string;
    icon: typeof Home;
    accent?: string;
  }
> = {
  index: { label: "Home", icon: Home },
  tasks: { label: "Tasks", icon: CheckSquare },
  focus: { label: "Focus", icon: Flame, accent: colors.cyan },
  timetable: { label: "Schedule", icon: CalendarDays },
  hub: { label: "Hub", icon: LayoutGrid },
};

const DOCK_PADDING_H = 6;

export function FloatingTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
}: CustomTabBarProps) {
  const { unreadCount, analytics } = useWorkspace();
  const { isReducedMotion } = useMotion();

  const [barWidth, setBarWidth] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const count = Math.max(1, state.routes.length);
  const slotWidth = barWidth > 0 ? (barWidth - DOCK_PADDING_H * 2) / count : 0;

  const indicatorX = useSharedValue(0);
  const dockVisibility = useSharedValue(1);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const s1 = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const s2 = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);

  useEffect(() => {
    dockVisibility.value = isReducedMotion
      ? keyboardVisible
        ? 0
        : 1
      : withTiming(keyboardVisible ? 0 : 1, {
          duration: keyboardVisible ? 160 : 240,
          easing: motionEasing.calm,
        });
  }, [keyboardVisible, isReducedMotion, dockVisibility]);

  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = state.index * slotWidth;
    indicatorX.value = isReducedMotion
      ? target
      : withSpring(target, motionSpring.mercury);
  }, [state.index, slotWidth, isReducedMotion, indicatorX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  }));

  const dockWrapStyle = useAnimatedStyle(() => ({
    opacity: dockVisibility.value,
    transform: [{ translateY: (1 - dockVisibility.value) * 32 }],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  return (
    <Animated.View
      pointerEvents={keyboardVisible ? "none" : "box-none"}
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 12) },
        dockWrapStyle,
      ]}
    >
      <View onLayout={onLayout} style={styles.bar}>
        <LinearGradient
          pointerEvents="none"
          colors={[
            "rgba(255, 255, 255, 0.06)",
            "rgba(139, 92, 246, 0.03)",
            "rgba(255, 255, 255, 0.01)",
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          pointerEvents="none"
          colors={gradients.specularRimStrong}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.topRim}
        />

        {/* Sliding mercury active pill */}
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicatorWrap,
              { width: slotWidth },
              indicatorStyle,
            ]}
          >
            <LinearGradient
              colors={
                state.routes[state.index]?.name === "focus"
                  ? ["rgba(103, 232, 249, 0.20)", "rgba(139, 92, 246, 0.20)"]
                  : ["rgba(139, 92, 246, 0.22)", "rgba(99, 102, 241, 0.14)"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.activePill}
            />
          </Animated.View>
        ) : null}

        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name] ?? {
            label: route.name,
            icon: LayoutGrid,
          };
          const Icon = meta.icon;
          const isFocused = state.index === index;

          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              haptic.tick();
              navigateToTab(route.key);
            }
          };

          const showDot =
            (route.name === "hub" && unreadCount > 0) ||
            (route.name === "tasks" && analytics.overdueTasksCount > 0);
          const iconColor = isFocused
            ? route.name === "focus"
              ? colors.cyan
              : colors.textPrimary
            : colors.textSubtle;

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={meta.label}
              style={({ pressed }) => [
                styles.tabBtn,
                pressed && { opacity: 0.72 },
              ]}
            >
              <View style={styles.iconWrap}>
                <Icon
                  size={isFocused ? 20 : 19}
                  color={iconColor}
                  strokeWidth={isFocused ? 2.25 : 1.75}
                />
                {showDot ? (
                  <View
                    style={[
                      styles.badgeDot,
                      {
                        backgroundColor:
                          route.name === "tasks" ? colors.rose : colors.cyan,
                      },
                    ]}
                  />
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
                style={[
                  styles.label,
                  isFocused
                    ? route.name === "focus"
                      ? styles.labelFocus
                      : styles.labelActive
                    : styles.labelInactive,
                ]}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 0,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    height: 66,
    paddingHorizontal: DOCK_PADDING_H,
    borderRadius: radius.dock,
    backgroundColor: "rgba(10, 15, 29, 0.90)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.13)",
    overflow: "hidden",
    ...shadows.dock,
  },
  topRim: {
    position: "absolute",
    top: 0,
    left: 28,
    right: 28,
    height: 1,
    zIndex: 2,
  },
  activeIndicatorWrap: {
    position: "absolute",
    top: 6,
    bottom: 6,
    left: DOCK_PADDING_H,
    paddingHorizontal: 3,
  },
  activePill: {
    flex: 1,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.24)",
  },
  tabBtn: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    zIndex: 1,
  },
  iconWrap: {
    position: "relative",
    width: 28,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeDot: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#0A0F1D",
  },
  label: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
  labelActive: {
    fontFamily: FONT_FAMILY.semiBold,
    color: colors.textPrimary,
  },
  labelFocus: {
    fontFamily: FONT_FAMILY.semiBold,
    color: colors.cyan,
  },
  labelInactive: {
    color: colors.textSubtle,
  },
});
