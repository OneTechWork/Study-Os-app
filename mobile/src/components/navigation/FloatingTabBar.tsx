import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Tabs } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import {
  CalendarDays,
  CheckSquare,
  Flame,
  Home,
  LayoutGrid,
} from "lucide-react-native";
import { useWorkspace } from "@/context/WorkspaceContext";
import { colors, gradients, radius, shadows } from "@/theme/tokens";

type CustomTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const TAB_META: Record<
  string,
  {
    label: string;
    icon: typeof Home;
    isCenter?: boolean;
  }
> = {
  index: { label: "Home", icon: Home },
  tasks: { label: "Tasks", icon: CheckSquare },
  focus: { label: "Focus", icon: Flame, isCenter: true },
  timetable: { label: "Schedule", icon: CalendarDays },
  hub: { label: "Hub", icon: LayoutGrid },
};

export function FloatingTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
}: CustomTabBarProps) {
  const { unreadCount, analytics } = useWorkspace();

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 10) },
      ]}
    >
      <View style={styles.bar}>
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
              Haptics.selectionAsync().catch(() => undefined);
              navigateToTab(route.key);
            }
          };

          if (meta.isCenter) {
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel="Focus Mode"
                style={({ pressed }) => [
                  styles.centerSlot,
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
              >
                <LinearGradient
                  colors={
                    isFocused
                      ? gradients.cyanViolet
                      : gradients.primaryButton
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.centerOrb, isFocused && styles.centerOrbActive]}
                >
                  <Icon size={24} color="#FFFFFF" strokeWidth={2.3} />
                </LinearGradient>
                <Text
                  style={[
                    styles.label,
                    isFocused ? styles.labelActive : styles.labelInactive,
                  ]}
                >
                  {meta.label}
                </Text>
              </Pressable>
            );
          }

          const showDot =
            (route.name === "hub" && unreadCount > 0) ||
            (route.name === "tasks" && analytics.overdueTasksCount > 0);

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
              <View style={[styles.iconPill, isFocused && styles.iconPillActive]}>
                <Icon
                  size={20}
                  color={isFocused ? colors.textPrimary : colors.textSubtle}
                  strokeWidth={isFocused ? 2.3 : 1.9}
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
                style={[
                  styles.label,
                  isFocused ? styles.labelActive : styles.labelInactive,
                ]}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 0,
  },
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 68,
    paddingHorizontal: 8,
    paddingBottom: 8,
    borderRadius: 26,
    backgroundColor: "rgba(9, 15, 34, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.22)",
    ...shadows.card,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingTop: 4,
  },
  iconPill: {
    width: 44,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  iconPillActive: {
    backgroundColor: "rgba(139, 92, 246, 0.22)",
  },
  badgeDot: {
    position: "absolute",
    top: 4,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#090F22",
  },
  centerSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 2,
    marginTop: -22,
  },
  centerOrb: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.canvas,
    ...shadows.glowViolet,
  },
  centerOrbActive: {
    borderColor: "rgba(34, 211, 238, 0.55)",
    ...shadows.glowCyan,
  },
  label: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.1,
  },
  labelActive: {
    color: colors.textPrimary,
  },
  labelInactive: {
    color: colors.textSubtle,
  },
});
