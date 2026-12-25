import React, { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { AuroraBackdrop } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { motionEasing } from "@/theme/motion";
import { colors, gradients, radius } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function BootScreen() {
  const { initializing, session, isInstituteAccount, onboardingCompleted } =
    useAuth();
  const { isReducedMotion } = useMotion();

  const reveal = useSharedValue(isReducedMotion ? 1 : 0);
  const glow = useSharedValue(0.65);
  const barX = useSharedValue(-60);

  useEffect(() => {
    if (isReducedMotion) {
      reveal.value = 1;
      glow.value = 0.8;
      return;
    }

    reveal.value = withTiming(1, {
      duration: 580,
      easing: motionEasing.calm,
    });
    glow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: motionEasing.smooth }),
        withTiming(0.55, { duration: 1500, easing: motionEasing.smooth }),
      ),
      -1,
      false,
    );
    barX.value = withRepeat(
      withTiming(140, { duration: 1150, easing: motionEasing.smooth }),
      -1,
      false,
    );

    return () => {
      cancelAnimation(glow);
      cancelAnimation(barX);
    };
  }, [isReducedMotion, reveal, glow, barX]);

  const emblemStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: (1 - reveal.value) * 14 }, { scale: 0.94 + reveal.value * 0.06 }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.55,
    transform: [{ scale: 0.92 + glow.value * 0.14 }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: barX.value }],
  }));

  if (!initializing) {
    if (!session) {
      return <Redirect href="/(auth)/login" />;
    }
    if (isInstituteAccount) {
      return <Redirect href="/institute-blocked" />;
    }
    if (!onboardingCompleted) {
      return <Redirect href="/onboarding" />;
    }
    return <Redirect href="/(tabs)" />;
  }

  return (
    <AuroraBackdrop intensity="auth">
      <View style={styles.center}>
        <Animated.View style={[styles.halo, haloStyle]}>
          <LinearGradient
            colors={["rgba(139, 92, 246, 0.34)", "rgba(103, 232, 249, 0.18)", "transparent"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        <Animated.View style={[styles.brandWrap, emblemStyle]}>
          <View style={styles.logoFrame}>
            <LinearGradient
              pointerEvents="none"
              colors={gradients.specularRimStrong}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topRim}
            />
            <Image
              source={require("../../assets/studyos-icon-3d.webp")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.brand}>StudyOS</Text>
          <Text style={styles.overline}>ACADEMIC OPERATING SYSTEM</Text>

          <View style={styles.loaderTrack}>
            <Animated.View style={[styles.loaderBar, barStyle]}>
              <LinearGradient
                colors={["transparent", colors.violet, colors.cyan, "transparent"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </AuroraBackdrop>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  halo: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    overflow: "hidden",
  },
  brandWrap: {
    alignItems: "center",
    gap: 10,
  },
  logoFrame: {
    width: 92,
    height: 92,
    borderRadius: 28,
    backgroundColor: "rgba(15, 22, 42, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 8,
  },
  topRim: {
    position: "absolute",
    top: 0,
    left: 18,
    right: 18,
    height: 1,
  },
  logo: {
    width: 68,
    height: 68,
  },
  brand: {
    fontFamily: FONT_FAMILY.extraBold,
    fontSize: 32,
    lineHeight: 36,
    color: colors.textPrimary,
    letterSpacing: -0.9,
  },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSubtle,
    letterSpacing: 1.8,
  },
  loaderTrack: {
    marginTop: 26,
    width: 112,
    height: 2.5,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
  },
  loaderBar: {
    width: 72,
    height: "100%",
    borderRadius: radius.pill,
    overflow: "hidden",
  },
});
