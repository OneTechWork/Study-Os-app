import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { colors, gradients, spacing } from "@/theme/tokens";

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardAware?: boolean;
  padded?: boolean;
  bottomInsetSpace?: number;
}

export function Screen({
  children,
  scroll = false,
  edges = ["top"],
  style,
  contentContainerStyle,
  refreshing = false,
  onRefresh,
  keyboardAware = false,
  padded = true,
  bottomInsetSpace = 0,
}: ScreenProps) {
  const inner = scroll ? (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.scrollContent,
        padded && styles.padded,
        bottomInsetSpace > 0 && { paddingBottom: bottomInsetSpace },
        contentContainerStyle,
      ]}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.violetBright}
            colors={[colors.violet, colors.cyan]}
            progressBackgroundColor={colors.surfaceElevated}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.flex,
        padded && styles.padded,
        bottomInsetSpace > 0 && { paddingBottom: bottomInsetSpace },
        contentContainerStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <View style={[styles.root, style]}>
      <LinearGradient
        colors={gradients.auroraBg}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      {/* Subtle Ambient Aurora Orbs */}
      <View pointerEvents="none" style={styles.orbViolet} />
      <View pointerEvents="none" style={styles.orbCyan} />

      <SafeAreaView style={styles.flex} edges={edges}>
        {keyboardAware ? (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            {inner}
          </KeyboardAvoidingView>
        ) : (
          inner
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  flex: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: spacing.screenPadding,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.xxxl,
  },
  orbViolet: {
    position: "absolute",
    top: -110,
    left: -90,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(139, 92, 246, 0.14)",
  },
  orbCyan: {
    position: "absolute",
    top: 120,
    right: -130,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(34, 211, 238, 0.08)",
  },
});
