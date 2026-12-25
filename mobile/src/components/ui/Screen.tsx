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
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { colors, spacing } from "@/theme/tokens";
import { AuroraBackdrop, type AuroraIntensity } from "./AuroraBackdrop";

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
  auroraIntensity?: AuroraIntensity;
  auroraBreathing?: boolean;
  provideBlurTarget?: boolean;
  /** Render a pinned sticky header above scroll content. */
  header?: React.ReactNode;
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
  auroraIntensity = "default",
  auroraBreathing = false,
  provideBlurTarget = false,
  header,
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
            tintColor={colors.cyan}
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
    <AuroraBackdrop
      intensity={auroraIntensity}
      breathing={auroraBreathing}
      provideBlurTarget={provideBlurTarget}
    >
      <SafeAreaView style={[styles.flex, style]} edges={edges}>
        {header ? <View style={padded ? styles.padded : undefined}>{header}</View> : null}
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
    </AuroraBackdrop>
  );
}

const styles = StyleSheet.create({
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
});
