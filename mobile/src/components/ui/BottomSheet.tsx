import React, { useEffect } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { useMotion } from "@/context/MotionContext";
import { haptic, motionEasing, motionSpring } from "@/theme/motion";
import { colors, gradients, radius, shadows, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrollable?: boolean;
  maxHeightPct?: number;
}

const DISMISS_THRESHOLD = 110;
const DISMISS_VELOCITY = 650;

export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  scrollable = true,
  maxHeightPct = 90,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { isReducedMotion } = useMotion();
  const translateY = useSharedValue(0);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateY.value = isReducedMotion ? 0 : 48;
      backdropOpacity.value = 0;
      translateY.value = isReducedMotion
        ? 0
        : withSpring(0, motionSpring.sheet);
      backdropOpacity.value = withTiming(1, {
        duration: 240,
        easing: motionEasing.calm,
      });
    }
  }, [visible, isReducedMotion, translateY, backdropOpacity]);

  const panGesture = Gesture.Pan()
    .activeOffsetY([10, 999])
    .onUpdate((event) => {
      // Gentle rubber-band resistance when dragging upward past detent
      if (event.translationY < 0) {
        translateY.value = event.translationY * 0.14;
      } else {
        translateY.value = event.translationY;
      }
    })
    .onEnd((event) => {
      if (
        event.translationY > DISMISS_THRESHOLD ||
        event.velocityY > DISMISS_VELOCITY
      ) {
        runOnJS(haptic.tick)();
        translateY.value = withTiming(420, { duration: 190 }, () => {
          runOnJS(onClose)();
        });
        backdropOpacity.value = withTiming(0, { duration: 180 });
      } else {
        translateY.value = withSpring(0, motionSpring.sheet);
      }
    });

  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            style={styles.backdropPress}
            onPress={onClose}
            accessibilityLabel="Close dialog"
            accessibilityRole="button"
          />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.sheetWrap}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.sheet,
              {
                maxHeight: `${maxHeightPct}%`,
                paddingBottom: Math.max(insets.bottom, spacing.lg),
              },
              sheetAnimStyle,
            ]}
          >
            <LinearGradient
              pointerEvents="none"
              colors={gradients.specularRimStrong}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topRim}
            />

            <GestureDetector gesture={panGesture}>
              <View style={styles.dragZone}>
                <View style={styles.handle} />
                <View style={styles.header}>
                  <View style={styles.headerText}>
                    <Text style={styles.title}>{title}</Text>
                    {subtitle ? (
                      <Text style={styles.subtitle}>{subtitle}</Text>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={() => {
                      haptic.tick();
                      onClose();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={10}
                    style={({ pressed }) => [
                      styles.closeBtn,
                      pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] },
                    ]}
                  >
                    <X size={17} color={colors.textSecondary} />
                  </Pressable>
                </View>
              </View>
            </GestureDetector>

            {scrollable ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.body}
              >
                {children}
              </ScrollView>
            ) : (
              <View style={styles.body}>{children}</View>
            )}

            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.overlayHeavy,
  },
  backdropPress: {
    flex: 1,
  },
  sheetWrap: {
    width: "100%",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#0B1120",
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    overflow: "hidden",
    ...shadows.dock,
  },
  topRim: {
    position: "absolute",
    top: 0,
    left: 28,
    right: 28,
    height: 1,
    zIndex: 2,
  },
  dragZone: {
    paddingTop: 10,
  },
  handle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.20)",
    marginBottom: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 17,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
});
