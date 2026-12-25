import { typeScale } from "./typography";

/**
 * StudyOS Android Design System — Midnight Aurora Liquid Glass
 * Restrained 5-layer optical hierarchy optimized for OLED Android screens,
 * 60fps mid-range GPU performance, and crisp WCAG contrast.
 */

export type SubjectColor =
  | "violet"
  | "blue"
  | "emerald"
  | "amber"
  | "rose"
  | "cyan";

export const colors = {
  // Layer 0 — Deep OLED Midnight Canvas
  canvas: "#070A12",
  canvasAbyss: "#04060B",
  canvasElevated: "#0A0F1C",

  // Layer 1–3 — Optical Glass & Navy Surfaces
  surface: "#0C1220",
  surfaceElevated: "#11192D",
  surfaceSheet: "rgba(10, 15, 28, 0.90)",
  surfaceObsidian: "rgba(14, 20, 36, 0.72)",
  surfaceObsidianStrong: "rgba(16, 23, 42, 0.86)",
  surfaceAurora: "rgba(15, 20, 40, 0.68)",
  surfaceFrosted: "rgba(12, 18, 34, 0.64)",
  surfaceCrystal: "rgba(18, 25, 48, 0.56)",
  surfaceCard: "rgba(14, 20, 36, 0.76)",
  surfaceSubcard: "rgba(20, 28, 50, 0.58)",
  surfaceInput: "rgba(9, 13, 25, 0.86)",
  surfaceInputFocused: "rgba(13, 19, 36, 0.95)",
  surfaceHover: "#18233F",
  overlay: "rgba(3, 5, 11, 0.72)",
  overlayHeavy: "rgba(3, 5, 11, 0.84)",

  // Hairlines, Specular Rims & Edge Refractions
  divider: "rgba(255, 255, 255, 0.06)",
  border: "rgba(255, 255, 255, 0.085)",
  borderSubtle: "rgba(255, 255, 255, 0.055)",
  borderSpecular: "rgba(255, 255, 255, 0.16)",
  borderSpecularSoft: "rgba(255, 255, 255, 0.10)",
  borderFrosted: "rgba(255, 255, 255, 0.13)",
  borderStrong: "rgba(167, 139, 250, 0.32)",
  borderFocus: "rgba(139, 92, 246, 0.68)",
  borderCyan: "rgba(103, 232, 249, 0.30)",

  // Typography Ink Hierarchy
  textPrimary: "#F8FAFC",
  textSecondary: "#CBD5E1",
  textMuted: "#94A3B8",
  textSubtle: "#64748B",
  textInverse: "#070A12",

  // Brand Accents (Keep saturated area <= 10–12% per screen)
  violet: "#8B5CF6",
  violetBright: "#A78BFA",
  violetSoftText: "#C4B5FD",
  violetDark: "#6D28D9",
  violetSoft: "rgba(139, 92, 246, 0.14)",
  violetSofter: "rgba(139, 92, 246, 0.08)",

  cyan: "#67E8F9",
  cyanCore: "#22D3EE",
  cyanDark: "#06B6D4",
  cyanSoft: "rgba(103, 232, 249, 0.12)",
  cyanSofter: "rgba(103, 232, 249, 0.07)",

  blue: "#3B82F6",
  blueSoft: "rgba(59, 130, 246, 0.13)",

  // Semantic Status Only
  emerald: "#10B981",
  emeraldBright: "#34D399",
  emeraldSoft: "rgba(16, 185, 129, 0.13)",
  amber: "#F59E0B",
  amberBright: "#FBBF24",
  amberSoft: "rgba(245, 158, 11, 0.13)",
  rose: "#F43F5E",
  roseBright: "#FB7185",
  roseSoft: "rgba(244, 63, 94, 0.13)",
} as const;

export interface SubjectPalette {
  key: SubjectColor;
  label: string;
  hex: string;
  bright: string;
  soft: string;
  border: string;
}

export const SUBJECT_PALETTES: Record<SubjectColor, SubjectPalette> = {
  violet: {
    key: "violet",
    label: "Violet",
    hex: "#8B5CF6",
    bright: "#C4B5FD",
    soft: "rgba(139, 92, 246, 0.14)",
    border: "rgba(139, 92, 246, 0.30)",
  },
  blue: {
    key: "blue",
    label: "Blue",
    hex: "#3B82F6",
    bright: "#93C5FD",
    soft: "rgba(59, 130, 246, 0.14)",
    border: "rgba(59, 130, 246, 0.30)",
  },
  emerald: {
    key: "emerald",
    label: "Emerald",
    hex: "#10B981",
    bright: "#6EE7B7",
    soft: "rgba(16, 185, 129, 0.14)",
    border: "rgba(16, 185, 129, 0.30)",
  },
  amber: {
    key: "amber",
    label: "Amber",
    hex: "#F59E0B",
    bright: "#FCD34D",
    soft: "rgba(245, 158, 11, 0.14)",
    border: "rgba(245, 158, 11, 0.30)",
  },
  rose: {
    key: "rose",
    label: "Rose",
    hex: "#F43F5E",
    bright: "#FDA4AF",
    soft: "rgba(244, 63, 94, 0.14)",
    border: "rgba(244, 63, 94, 0.30)",
  },
  cyan: {
    key: "cyan",
    label: "Cyan",
    hex: "#06B6D4",
    bright: "#67E8F9",
    soft: "rgba(103, 232, 249, 0.13)",
    border: "rgba(103, 232, 249, 0.30)",
  },
};

export const SUBJECT_COLORS: SubjectColor[] = [
  "violet",
  "cyan",
  "blue",
  "emerald",
  "amber",
  "rose",
];

export function normalizeSubjectColor(value?: string | null): SubjectColor {
  if (value && value in SUBJECT_PALETTES) {
    return value as SubjectColor;
  }
  return "violet";
}

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  screenPadding: 20,
  tabBarHeight: 72,
  dockClearance: 108,
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 28,
  dock: 30,
  pill: 999,
} as const;

// Legacy alias kept compatible with existing screens during phased rebuild
export const typography = {
  hero: typeScale.display,
  h1: typeScale.titleLarge,
  h2: typeScale.title,
  h3: typeScale.cardTitle,
  body: typeScale.body,
  bodyMedium: typeScale.bodyMedium,
  bodySemi: typeScale.bodySemi,
  caption: typeScale.caption,
  micro: typeScale.micro,
  overline: typeScale.overline,
} as const;

export const gradients = {
  primaryButton: ["#8B5CF6", "#6D28D9"] as const,
  primaryLiquid: ["#8B5CF6", "#6366F1", "#22D3EE"] as const,
  heroAccent: ["#8B5CF6", "#6366F1", "#67E8F9"] as const,
  cyanViolet: ["#67E8F9", "#8B5CF6"] as const,
  violetCyan: ["#8B5CF6", "#67E8F9"] as const,
  emeraldAccent: ["#10B981", "#059669"] as const,
  roseAccent: ["#F43F5E", "#E11D48"] as const,
  auroraBg: ["#070A12", "#090E1C", "#060910"] as const,
  focusBg: ["#05070E", "#070B16", "#04060B"] as const,
  auroraSheen: [
    "rgba(139, 92, 246, 0.14)",
    "rgba(103, 232, 249, 0.04)",
    "rgba(10, 15, 28, 0.0)",
  ] as const,
  specularRim: [
    "rgba(255, 255, 255, 0.02)",
    "rgba(255, 255, 255, 0.22)",
    "rgba(255, 255, 255, 0.03)",
  ] as const,
  specularRimStrong: [
    "rgba(167, 139, 250, 0.08)",
    "rgba(255, 255, 255, 0.30)",
    "rgba(103, 232, 249, 0.12)",
  ] as const,
  cardGlow: ["rgba(139, 92, 246, 0.12)", "rgba(12, 18, 32, 0.80)"] as const,
  surface: ["rgba(18, 26, 46, 0.84)", "rgba(11, 16, 30, 0.88)"] as const,
  dividerFade: [
    "rgba(255, 255, 255, 0.0)",
    "rgba(255, 255, 255, 0.08)",
    "rgba(255, 255, 255, 0.0)",
  ] as const,
};

export const shadows = {
  none: {
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  card: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 4,
  },
  dock: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.42,
    shadowRadius: 26,
    elevation: 10,
  },
  glowViolet: {
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
  },
  glowCyan: {
    shadowColor: "#67E8F9",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 5,
  },
} as const;
