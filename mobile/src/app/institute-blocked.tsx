import React, { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import { Building2, ExternalLink, LogOut } from "lucide-react-native";
import {
  Badge,
  GlassSurface,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { STUDYOS_WEB_URL } from "@/lib/constants";
import { enterSection } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function InstituteBlockedScreen() {
  const { signOut, user } = useAuth();
  const { isReducedMotion } = useMotion();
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
    <Screen padded auroraIntensity="auth" contentContainerStyle={styles.center}>
      <Animated.View entering={enterSection(0, isReducedMotion)}>
        <GlassSurface
          material="aurora"
          borderRadius={radius.xl}
          blurIntensity={0}
          contentStyle={styles.cardInner}
        >
          <View style={styles.iconOrb}>
            <Building2 size={28} color={colors.violetBright} />
          </View>
          <Badge label="STUDENT APP ONLY" variant="violet" />
          <Text style={styles.title}>Institute Account Detected</Text>
          <Text style={styles.body}>
            You signed in as{" "}
            <Text style={styles.emailHighlight}>
              {user?.email ?? "an institute owner"}
            </Text>
            . This Android app is dedicated exclusively to students. Please
            manage batches, homework, tests, and analytics on the StudyOS Web
            Portal.
          </Text>
          <View style={styles.actions}>
            <PrimaryButton
              title="Open Web Portal"
              pill
              size="lg"
              onPress={() =>
                Linking.openURL(`${STUDYOS_WEB_URL}/institute/dashboard`).catch(
                  () => undefined,
                )
              }
              icon={<ExternalLink size={16} color="#FFFFFF" />}
              fullWidth
            />
            <SecondaryButton
              title="Sign Out & Switch Account"
              pill
              size="lg"
              onPress={handleSignOut}
              loading={signingOut}
              icon={<LogOut size={16} color={colors.textSecondary} />}
              fullWidth
            />
          </View>
        </GlassSurface>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
  },
  cardInner: {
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
    fontFamily: FONT_FAMILY.bold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.textPrimary,
    textAlign: "center",
    letterSpacing: -0.45,
  },
  body: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 21,
  },
  emailHighlight: {
    fontFamily: FONT_FAMILY.semiBold,
    color: colors.textPrimary,
  },
  actions: {
    width: "100%",
    gap: 10,
    marginTop: 8,
  },
});
