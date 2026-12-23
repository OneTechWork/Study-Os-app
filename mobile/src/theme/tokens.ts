/**
 * StudyOS Android Design System — Midnight Aurora Dark Language
 * Matches the StudyOS brand identity while optimized for OLED Android screens,
 * touch ergonomics (min 44-48dp targets), and sharp contrast.
 */

export type SubjectColor =
  | "violet"
  | "blue"
  | "emerald"
  | "amber"
  | "rose"
  | "cyan";

export const colors = {
  // Deep Midnight Canvas & Surfaces
  canvas: "#050A18",
  canvasElevated: "#070E21",
  surface: "#0B132B",
  surfaceElevated: "#111C3A",
  surfaceCard: "rgba(15, 23, 49, 0.88)",
  surfaceSubcard: "rgba(22, 33, 66, 0.72)",
  surfaceInput: "rgba(8, 14, 32, 0.92)",
  surfaceHover: "#182752",
  overlay: "rgba(2, 6, 20, 0.78)",

  // Borders & Highlights
  border: "rgba(255, 255, 255, 0.08)",
  borderSubtle: "rgba(255, 255, 255, 0.05)",
  borderStrong: "rgba(167, 139, 250, 0.34)",
  borderFocus: "rgba(139, 92, 246, 0.72)",
  borderCyan: "rgba(34, 211, 238, 0.30)",

  // Typography
  textPrimary: "#F8FAFC",
  textSecondary: "#CBD5E1",
  textMuted: "#94A3B8",
  textSubtle: "#64748B",
  textInverse: "#050A18",

  // Brand Accents
  violet: "#8B5CF6",
  violetBright: "#A78BFA",
  violetDark: "#6D28D9",
  violetSoft: "rgba(139, 92, 246, 0.16)",
  cyan: "#22D3EE",
  cyanDark: "#06B6D4",
  cyanSoft: "rgba(34, 211, 238, 0.14)",
  blue: "#3B82F6",
  blueSoft: "rgba(59, 130, 246, 0.15)",

  // Semantic Status
  emerald: "#10B981",
  emeraldBright: "#34D399",
  emeraldSoft: "rgba(16, 185, 129, 0.15)",
  amber: "#F59E0B",
  amberBright: "#FBBF24",
  amberSoft: "rgba(245, 158, 11, 0.15)",
  rose: "#F43F5E",
  roseBright: "#FB7185",
  roseSoft: "rgba(244, 63, 94, 0.15)",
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
    soft: "rgba(139, 92, 246, 0.16)",
    border: "rgba(139, 92, 246, 0.36)",
  },
  blue: {
    key: "blue",
    label: "Blue",
    hex: "#3B82F6",
    bright: "#93C5FD",
    soft: "rgba(59, 130, 246, 0.16)",
    border: "rgba(59, 130, 246, 0.36)",
  },
  emerald: {
    key: "emerald",
    label: "Emerald",
    hex: "#10B981",
    bright: "#6EE7B7",
    soft: "rgba(16, 185, 129, 0.16)",
    border: "rgba(16, 185, 129, 0.36)",
  },
  amber: {
    key: "amber",
    label: "Amber",
    hex: "#F59E0B",
    bright: "#FCD34D",
    soft: "rgba(245, 158, 11, 0.16)",
    border: "rgba(245, 158, 11, 0.36)",
  },
  rose: {
    key: "rose",
    label: "Rose",
    hex: "#F43F5E",
    bright: "#FDA4AF",
    soft: "rgba(244, 63, 94, 0.16)",
    border: "rgba(244, 63, 94, 0.36)",
  },
  cyan: {
    key: "cyan",
    label: "Cyan",
    hex: "#06B6D4",
    bright: "#67E8F9",
    soft: "rgba(6, 182, 212, 0.16)",
    border: "rgba(6, 182, 212, 0.36)",
  },
};

export const SUBJECT_COLORS: SubjectColor[] = [
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
];

export function normalizeSubjectColor(value?: string | null): SubjectColor {
  if (value && value in SUBJECT_PALETTES) {
    return value as SubjectColor;
  }
  return "violet";
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  screenPadding: 16,
  tabBarHeight: 74,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 28,
  pill: 999,
} as const;

export const typography = {
  hero: { fontSize: 32, lineHeight: 38, fontWeight: "700" as const, letterSpacing: -0.8 },
  h1: { fontSize: 26, lineHeight: 32, fontWeight: "700" as const, letterSpacing: -0.5 },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: "700" as const, letterSpacing: -0.3 },
  h3: { fontSize: 16, lineHeight: 22, fontWeight: "600" as const, letterSpacing: -0.1 },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
  bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: "500" as const },
  bodySemi: { fontSize: 14, lineHeight: 20, fontWeight: "600" as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" as const },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: "600" as const, letterSpacing: 0.4 },
  overline: { fontSize: 10, lineHeight: 14, fontWeight: "700" as const, letterSpacing: 1.2 },
} as const;

export const gradients = {
  primaryButton: ["#8B5CF6", "#6D28D9"] as const,
  heroAccent: ["#8B5CF6", "#3B82F6", "#22D3EE"] as const,
  cyanViolet: ["#22D3EE", "#8B5CF6"] as const,
  emeraldAccent: ["#10B981", "#059669"] as const,
  roseAccent: ["#F43F5E", "#E11D48"] as const,
  auroraBg: ["#050A18", "#081229", "#050915"] as const,
  cardGlow: ["rgba(139, 92, 246, 0.14)", "rgba(11, 19, 43, 0.85)"] as const,
  surface: ["rgba(17, 28, 58, 0.92)", "rgba(11, 19, 43, 0.94)"] as const,
};

export const shadows = {
  card: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
    elevation: 6,
  },
  glowViolet: {
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.38,
    shadowRadius: 14,
    elevation: 8,
  },
  glowCyan: {
    shadowColor: "#22D3EE",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;
