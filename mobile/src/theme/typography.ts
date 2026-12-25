/**
 * Plus Jakarta Sans font family tokens loaded via @expo-google-fonts/plus-jakarta-sans.
 * Pure TypeScript (no react-native runtime import) so Node domain tests compile cleanly.
 * Never pair `fontWeight` with custom Android `fontFamily` names to avoid faux-bolding.
 */

export interface FontStyleToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  fontVariant?: ["tabular-nums"];
  textTransform?: "uppercase";
}

export const FONT_FAMILY = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semiBold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extraBold: "PlusJakartaSans_800ExtraBold",
} as const;

export const tabularNums: { fontVariant: ["tabular-nums"] } = {
  fontVariant: ["tabular-nums"],
};

export const typeScale = {
  heroDisplay: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.4,
    fontVariant: ["tabular-nums"],
  } satisfies FontStyleToken,
  display: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.9,
    fontVariant: ["tabular-nums"],
  } satisfies FontStyleToken,
  metric: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.45,
    fontVariant: ["tabular-nums"],
  } satisfies FontStyleToken,
  titleLarge: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.55,
  } satisfies FontStyleToken,
  title: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
  } satisfies FontStyleToken,
  sectionTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.15,
  } satisfies FontStyleToken,
  cardTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.15,
  } satisfies FontStyleToken,
  body: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14,
    lineHeight: 21,
  } satisfies FontStyleToken,
  bodyLarge: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
    lineHeight: 22,
  } satisfies FontStyleToken,
  bodyMedium: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 14,
    lineHeight: 20,
  } satisfies FontStyleToken,
  bodySemi: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
    lineHeight: 20,
  } satisfies FontStyleToken,
  label: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13,
    lineHeight: 17,
    letterSpacing: -0.05,
  } satisfies FontStyleToken,
  caption: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.05,
    fontVariant: ["tabular-nums"],
  } satisfies FontStyleToken,
  micro: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
  } satisfies FontStyleToken,
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 1.15,
    textTransform: "uppercase",
  } satisfies FontStyleToken,
} as const;
