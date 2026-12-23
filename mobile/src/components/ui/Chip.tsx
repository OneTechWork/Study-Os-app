import React from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import * as Haptics from "expo-haptics";
import { colors, radius } from "@/theme/tokens";

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  dotColor?: string;
  badgeCount?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Chip({
  label,
  selected = false,
  onPress,
  dotColor,
  badgeCount,
  style,
  accessibilityLabel,
}: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
    >
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      <Text style={[styles.label, selected && styles.labelSelected]}>
        {label}
      </Text>
      {typeof badgeCount === "number" && badgeCount > 0 ? (
        <View style={[styles.countPill, selected && styles.countPillSelected]}>
          <Text style={[styles.countText, selected && styles.countTextSelected]}>
            {badgeCount}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(15, 23, 49, 0.72)",
  },
  selected: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.violetSoft,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textMuted,
  },
  labelSelected: {
    color: colors.textPrimary,
  },
  countPill: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  countPillSelected: {
    backgroundColor: colors.violet,
  },
  countText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  countTextSelected: {
    color: colors.textPrimary,
  },
});
