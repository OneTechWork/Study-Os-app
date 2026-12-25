import React from "react";
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useBlurTarget, type BlurTargetRef } from "./AuroraBackdrop";
import { colors, gradients, radius, shadows } from "@/theme/tokens";

export type GlassMaterial =
  | "open"
  | "obsidian"
  | "aurora"
  | "frosted"
  | "crystal"
  | "danger"
  | "emerald";

interface GlassSurfaceProps {
  children?: React.ReactNode;
  material?: GlassMaterial;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  borderRadius?: number;
  /** Override blur target ref for Android dimezisBlurViewSdk31Plus. */
  blurTarget?: BlurTargetRef | null;
  /** Blur intensity (only applied on frosted/crystal when blurTarget is available on Android or on iOS). */
  blurIntensity?: number;
  /** Optional subtle specular top-edge sheen (default true except "open"). */
  specular?: boolean;
}

const MATERIAL_STYLES: Record<
  GlassMaterial,
  {
    bg: string;
    border: string;
    rimColors: readonly [string, string, string];
    sheenColors: readonly [string, string] | readonly [string, string, string] | null;
    blurDefault: number;
    shadow: ViewStyle;
  }
> = {
  open: {
    bg: "transparent",
    border: "transparent",
    rimColors: ["transparent", "transparent", "transparent"],
    sheenColors: null,
    blurDefault: 0,
    shadow: shadows.none,
  },
  obsidian: {
    bg: colors.surfaceObsidian,
    border: colors.border,
    rimColors: gradients.specularRim,
    sheenColors: [
      "rgba(255, 255, 255, 0.035)",
      "rgba(255, 255, 255, 0.0)",
    ],
    blurDefault: 0,
    shadow: shadows.card,
  },
  aurora: {
    bg: colors.surfaceAurora,
    border: colors.borderStrong,
    rimColors: gradients.specularRimStrong,
    sheenColors: gradients.auroraSheen,
    blurDefault: 18,
    shadow: shadows.glowViolet,
  },
  frosted: {
    bg: colors.surfaceFrosted,
    border: colors.borderFrosted,
    rimColors: gradients.specularRim,
    sheenColors: [
      "rgba(255, 255, 255, 0.06)",
      "rgba(255, 255, 255, 0.01)",
    ],
    blurDefault: 28,
    shadow: shadows.dock,
  },
  crystal: {
    bg: colors.surfaceCrystal,
    border: "rgba(103, 232, 249, 0.22)",
    rimColors: gradients.specularRimStrong,
    sheenColors: [
      "rgba(103, 232, 249, 0.09)",
      "rgba(139, 92, 246, 0.05)",
      "rgba(255, 255, 255, 0.01)",
    ],
    blurDefault: 24,
    shadow: shadows.card,
  },
  danger: {
    bg: "rgba(38, 12, 22, 0.78)",
    border: "rgba(244, 63, 94, 0.30)",
    rimColors: [
      "rgba(244, 63, 94, 0.04)",
      "rgba(251, 113, 133, 0.26)",
      "rgba(244, 63, 94, 0.04)",
    ],
    sheenColors: ["rgba(244, 63, 94, 0.08)", "rgba(244, 63, 94, 0.0)"],
    blurDefault: 0,
    shadow: shadows.none,
  },
  emerald: {
    bg: "rgba(8, 30, 28, 0.76)",
    border: "rgba(16, 185, 129, 0.28)",
    rimColors: [
      "rgba(16, 185, 129, 0.04)",
      "rgba(52, 211, 153, 0.26)",
      "rgba(16, 185, 129, 0.04)",
    ],
    sheenColors: ["rgba(16, 185, 129, 0.08)", "rgba(16, 185, 129, 0.0)"],
    blurDefault: 0,
    shadow: shadows.none,
  },
};

export function GlassSurface({
  children,
  material = "obsidian",
  style,
  contentStyle,
  borderRadius = radius.lg,
  blurTarget,
  blurIntensity,
  specular = material !== "open",
}: GlassSurfaceProps) {
  const ctxBlurTarget = useBlurTarget();
  const resolvedTarget = blurTarget ?? ctxBlurTarget;
  const spec = MATERIAL_STYLES[material];
  const intensity = blurIntensity ?? spec.blurDefault;

  const canUseBlur =
    intensity > 0 &&
    (material === "frosted" || material === "crystal" || material === "aurora") &&
    (Platform.OS === "ios" || Boolean(resolvedTarget?.current));

  return (
    <View
      style={[
        styles.outer,
        {
          borderRadius,
          borderColor: spec.border,
          borderWidth: material === "open" ? 0 : 1,
          backgroundColor: spec.bg,
        },
        spec.shadow,
        style,
      ]}
    >
      {canUseBlur ? (
        <BlurView
          tint="dark"
          intensity={intensity}
          blurReductionFactor={4}
          blurMethod={
            Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined
          }
          blurTarget={Platform.OS === "android" ? resolvedTarget ?? undefined : undefined}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
          pointerEvents="none"
        />
      ) : null}

      {spec.sheenColors ? (
        <LinearGradient
          pointerEvents="none"
          colors={spec.sheenColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      ) : null}

      {specular ? (
        <LinearGradient
          pointerEvents="none"
          colors={spec.rimColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.specularRim,
            {
              left: Math.min(borderRadius * 0.7, 22),
              right: Math.min(borderRadius * 0.7, 22),
            },
          ]}
        />
      ) : null}

      {contentStyle ? <View style={contentStyle}>{children}</View> : children}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    overflow: "hidden",
    position: "relative",
  },
  specularRim: {
    position: "absolute",
    top: 0,
    height: 1,
    zIndex: 2,
  },
});
