import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { motionDuration } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

export function Input({
  label,
  error,
  hint,
  leftIcon,
  rightSlot,
  containerStyle,
  style,
  multiline,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const focusAnim = useSharedValue(0);

  const animatedFieldStyle = useAnimatedStyle(() => {
    if (error) {
      return {
        borderColor: colors.rose,
        backgroundColor: "rgba(32, 12, 22, 0.72)",
      };
    }
    return {
      borderColor: interpolateColor(
        focusAnim.value,
        [0, 1],
        [colors.border, colors.borderCyan],
      ),
      backgroundColor: interpolateColor(
        focusAnim.value,
        [0, 1],
        [colors.surfaceInput, colors.surfaceInputFocused],
      ),
    };
  });

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? (
        <Text style={[styles.label, focused && styles.labelFocused]}>
          {label}
        </Text>
      ) : null}
      <Animated.View
        style={[
          styles.field,
          multiline && styles.fieldMultiline,
          animatedFieldStyle,
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={colors.textSubtle}
          selectionColor={colors.cyan}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            focusAnim.value = withTiming(1, { duration: motionDuration.fast });
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            focusAnim.value = withTiming(0, { duration: motionDuration.fast });
            onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.inputMultiline, style]}
          {...props}
        />
        {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
      </Animated.View>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export const GlassInput = Input;

const styles = StyleSheet.create({
  wrap: {
    gap: 7,
  },
  label: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.textMuted,
    letterSpacing: 0.1,
  },
  labelFocused: {
    color: colors.textPrimary,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md + 2,
  },
  fieldMultiline: {
    minHeight: 96,
    alignItems: "flex-start",
    paddingVertical: spacing.sm,
  },
  leftIcon: {
    marginRight: 10,
  },
  rightSlot: {
    marginLeft: 8,
  },
  input: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    color: colors.textPrimary,
    fontSize: 14.5,
    paddingVertical: 11,
  },
  inputMultiline: {
    textAlignVertical: "top",
    minHeight: 78,
  },
  error: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: colors.roseBright,
  },
  hint: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textSubtle,
  },
});
