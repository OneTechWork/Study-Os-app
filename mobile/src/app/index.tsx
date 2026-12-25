import React, { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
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

  const streakX = useSharedValue(-360);
  const streakOpacity = useSharedValue(0);
  const emblemScale = useSharedValue(0.76);
  const emblemOpacity = useSharedValue(0);
  const impactFlash = useSharedValue(0);
  const textProgress = useSharedValue(0);

  useEffect(() => {
    if (isReducedMotion) {
      cancelAnimation(streakX);
      cancelAnimation(streakOpacity);
      cancelAnimation(emblemScale);
      cancelAnimation(emblemOpacity);
      cancelAnimation(impactFlash);
      cancelAnimation(textProgress);

      streakOpacity.value = 0;
      emblemScale.value = 1;
      emblemOpacity.value = 1;
      impactFlash.value = 0;
      textProgress.value = 1;
      return;
    }

    // 1. Signature horizontal aurora light-streak sweep
    streakOpacity.value = withSequence(
      withTiming(0.95, { duration: 120, easing: Easing.out(Easing.quad) }),
      withDelay(180, withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) })),
    );
    streakX.value = withTiming(380, {
      duration: 520,
      easing: Easing.out(Easing.cubic),
    });

    // 2. Zoom-through emblem lock-in + subtle impact flash
    emblemOpacity.value = withDelay(
      140,
      withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }),
    );
    emblemScale.value = withDelay(
      140,
      withSequence(
        withTiming(1.09, { duration: 280, easing: Easing.out(Easing.exp) }),
        withTiming(1, { duration: 180, easing: motionEasing.calm }),
      ),
    );
    impactFlash.value = withDelay(
      340,
      withSequence(
        withTiming(0.72, { duration: 140, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }),
      ),
    );

    // 3. Brand wordmark & overline reveal
    textProgress.value = withDelay(
      420,
      withTiming(1, { duration: 340, easing: motionEasing.calm }),
    );

    return () => {
      cancelAnimation(streakX);
      cancelAnimation(streakOpacity);
      cancelAnimation(emblemScale);
      cancelAnimation(emblemOpacity);
      cancelAnimation(impactFlash);
      cancelAnimation(textProgress);
    };
  }, [
    isReducedMotion,
    streakX,
    streakOpacity,
    emblemScale,
    emblemOpacity,
    impactFlash,
    textProgress,
  ]);

  const streakStyle = useAnimatedStyle(() => ({
    opacity: streakOpacity.value,
    transform: [{ translateX: streakX.value }, { skewX: "-16deg" }],
  }));

  const emblemStyle = useAnimatedStyle(() => ({
    opacity: emblemOpacity.value,
    transform: [{ scale: emblemScale.value }],
  }));

  const flashStyle = useAnimatedStyle(() => ({
    opacity: impactFlash.value,
    transform: [{ scale: 0.75 + impactFlash.value * 0.85 }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textProgress.value,
    transform: [{ translateY: (1 - textProgress.value) * 10 }],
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
        {/* Impact aura pulse behind the emblem */}
        <Animated.View pointerEvents="none" style={[styles.impactHalo, flashStyle]}>
          <LinearGradient
            colors={[
              "rgba(139, 92, 246, 0.52)",
              "rgba(103, 232, 249, 0.28)",
              "transparent",
            ]}
            start={{ x: 0.2, y: 0.2 }}
            end={{ x: 0.85, y: 0.85 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        {/* Netflix-inspired light streak sweep */}
        <Animated.View pointerEvents="none" style={[styles.streakWrap, streakStyle]}>
          <LinearGradient
            colors={[
              "transparent",
              "rgba(139, 92, 246, 0.55)",
              "rgba(255, 255, 255, 0.92)",
              "rgba(103, 232, 249, 0.65)",
              "transparent",
            ]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        {/* Center Glass Emblem */}
        <Animated.View style={[styles.brandWrap, emblemStyle]}>
          <View style={styles.logoFrame}>
            <LinearGradient
              pointerEvents="none"
              colors={[
                "rgba(139, 92, 246, 0.18)",
                "rgba(15, 22, 42, 0.82)",
                "rgba(103, 232, 249, 0.12)",
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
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

          <Animated.View style={[styles.textBlock, textStyle]}>
            <Text style={styles.brand}>StudyOS</Text>
            <Text style={styles.overline}>ACADEMIC OPERATING SYSTEM</Text>
          </Animated.View>

          <View style={styles.loaderTrack}>
            <Animated.View style={[styles.loaderFill, textStyle]}>
              <LinearGradient
                colors={[colors.violet, colors.cyan]}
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
    overflow: "hidden",
  },
  impactHalo: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  streakWrap: {
    position: "absolute",
    width: 240,
    height: 112,
    borderRadius: radius.pill,
  },
  brandWrap: {
    alignItems: "center",
    gap: 10,
  },
  logoFrame: {
    width: 104,
    height: 104,
    borderRadius: 30,
    backgroundColor: "rgba(15, 22, 42, 0.80)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 6,
  },
  topRim: {
    position: "absolute",
    top: 0,
    left: 16,
    right: 16,
    height: 1.2,
  },
  logo: {
    width: 76,
    height: 76,
  },
  textBlock: {
    alignItems: "center",
    gap: 6,
  },
  brand: {
    fontFamily: FONT_FAMILY.extraBold,
    fontSize: 34,
    lineHeight: 38,
    color: colors.textPrimary,
    letterSpacing: -1,
  },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSubtle,
    letterSpacing: 2,
  },
  loaderTrack: {
    marginTop: 22,
    width: 96,
    height: 2,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
  },
  loaderFill: {
    width: "100%",
    height: "100%",
  },
});
