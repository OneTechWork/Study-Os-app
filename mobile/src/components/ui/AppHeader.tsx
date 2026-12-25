import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import { router } from "expo-router";
import { colors, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";
import { PremiumIconButton } from "./PremiumIconButton";

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  overline?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
}

export function AppHeader({
  title,
  subtitle,
  overline,
  showBack = true,
  onBack,
  rightSlot,
}: AppHeaderProps) {
  return (
    <View style={styles.row}>
      {showBack ? (
        <PremiumIconButton
          icon={<ChevronLeft size={20} color={colors.textPrimary} />}
          onPress={onBack ?? (() => router.back())}
          accessibilityLabel="Go back"
          size={40}
          variant="obsidian"
        />
      ) : null}
      <View style={styles.textWrap}>
        {overline ? (
          <Text numberOfLines={1} style={styles.overline}>
            {overline}
          </Text>
        ) : null}
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={styles.subtitle}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightSlot ? <View style={styles.right}>{rightSlot}</View> : null}
    </View>
  );
}

interface SectionHeaderProps {
  title: string;
  overline?: string;
  actionLabel?: string;
  onAction?: () => void;
  rightSlot?: React.ReactNode;
}

export function SectionHeader({
  title,
  overline,
  actionLabel,
  onAction,
  rightSlot,
}: SectionHeaderProps) {
  return (
    <View style={styles.sectionWrap}>
      {overline ? <Text style={styles.sectionOverline}>{overline}</Text> : null}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {rightSlot ? (
          rightSlot
        ) : actionLabel && onAction ? (
          <Pressable
            onPress={onAction}
            hitSlop={10}
            style={({ pressed }) => [pressed && { opacity: 0.65 }]}
          >
            <Text style={styles.sectionAction}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.cyan,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 1,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.textPrimary,
    letterSpacing: -0.45,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionWrap: {
    gap: 2,
    marginTop: 4,
  },
  sectionOverline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSubtle,
    letterSpacing: 1.15,
    textTransform: "uppercase",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15.5,
    lineHeight: 21,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  sectionAction: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.cyan,
  },
});
