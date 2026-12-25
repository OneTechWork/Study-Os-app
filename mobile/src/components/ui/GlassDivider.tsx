import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, gradients } from "@/theme/tokens";

interface GlassDividerProps {
  style?: StyleProp<ViewStyle>;
  fadeEdges?: boolean;
  inset?: number;
}

export function GlassDivider({
  style,
  fadeEdges = false,
  inset = 0,
}: GlassDividerProps) {
  if (fadeEdges) {
    return (
      <LinearGradient
        colors={gradients.dividerFade}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.line, inset > 0 && { marginHorizontal: inset }, style]}
      />
    );
  }

  return (
    <View
      style={[
        styles.solidLine,
        inset > 0 && { marginHorizontal: inset },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  line: {
    height: 1,
    width: "100%",
  },
  solidLine: {
    height: StyleSheet.hairlineWidth,
    width: "100%",
    backgroundColor: colors.divider,
  },
});
