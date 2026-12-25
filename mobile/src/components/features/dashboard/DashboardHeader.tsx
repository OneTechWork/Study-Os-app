import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Bell, Share2 } from "lucide-react-native";
import { PremiumIconButton } from "@/components/ui";
import { getInitials } from "@/lib/date-utils";
import { colors, SUBJECT_PALETTES, type SubjectColor } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

interface DashboardHeaderProps {
  greeting: string;
  firstName: string;
  fullName: string;
  avatarColor: SubjectColor;
  unreadCount: number;
}

export function DashboardHeader({
  greeting,
  firstName,
  fullName,
  avatarColor,
  unreadCount,
}: DashboardHeaderProps) {
  const palette = SUBJECT_PALETTES[avatarColor];

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.push("/profile")}
        accessibilityRole="button"
        accessibilityLabel="Open student profile"
        style={({ pressed }) => [
          styles.avatar,
          {
            backgroundColor: palette.soft,
            borderColor: palette.border,
          },
          pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
        ]}
      >
        <Text style={[styles.avatarText, { color: palette.bright }]}>
          {getInitials(fullName || "SO")}
        </Text>
      </Pressable>

      <View style={styles.textCol}>
        <Text style={styles.greeting} numberOfLines={1}>
          {greeting}
        </Text>
        <Text style={styles.name} numberOfLines={1}>
          {firstName}
        </Text>
      </View>

      <View style={styles.actions}>
        <PremiumIconButton
          icon={<Share2 size={17} color={colors.textSecondary} strokeWidth={1.9} />}
          onPress={() => router.push("/share-card")}
          accessibilityLabel="Share progress card"
          size={40}
          variant="obsidian"
        />
        <PremiumIconButton
          icon={<Bell size={18} color={colors.textPrimary} strokeWidth={1.9} />}
          onPress={() => router.push("/notifications")}
          accessibilityLabel={
            unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
          }
          size={40}
          variant="frosted"
          dot={unreadCount > 0}
          dotColor={colors.cyan}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 4,
    paddingBottom: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  textCol: {
    flex: 1,
    gap: 1,
  },
  greeting: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  name: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 20,
    lineHeight: 24,
    color: colors.textPrimary,
    letterSpacing: -0.45,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
