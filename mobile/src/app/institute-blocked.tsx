import React, { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Building2, ExternalLink, LogOut } from "lucide-react-native";
import { Badge, Button, GlassCard, Screen } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { STUDYOS_WEB_URL } from "@/lib/constants";
import { colors, spacing } from "@/theme/tokens";

export default function InstituteBlockedScreen() {
  const { signOut, user } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/(auth)/login");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Screen padded contentContainerStyle={styles.center}>
      <GlassCard style={styles.card}>
        <View style={styles.iconOrb}>
          <Building2 size={30} color={colors.violetBright} />
        </View>
        <Badge label="STUDENT APP ONLY" variant="violet" />
        <Text style={styles.title}>Institute Account Detected</Text>
        <Text style={styles.body}>
          You signed in as {user?.email ?? "an institute owner"}. The StudyOS
          Android app is built exclusively for students. Please manage your
          batches, homework, tests, and analytics from the StudyOS Web Portal.
        </Text>
        <Button
          title="Open Web Portal"
          onPress={() => Linking.openURL(`${STUDYOS_WEB_URL}/institute/dashboard`).catch(() => undefined)}
          icon={<ExternalLink size={16} color={colors.textPrimary} />}
          fullWidth
        />
        <Button
          title="Sign Out & Switch Account"
          variant="secondary"
          onPress={handleSignOut}
          loading={signingOut}
          icon={<LogOut size={16} color={colors.textSecondary} />}
          fullWidth
        />
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
  },
  card: {
    alignItems: "center",
    padding: spacing.xxl,
    gap: 14,
  },
  iconOrb: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: colors.violetSoft,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.textPrimary,
    textAlign: "center",
    letterSpacing: -0.4,
  },
  body: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 6,
  },
});
