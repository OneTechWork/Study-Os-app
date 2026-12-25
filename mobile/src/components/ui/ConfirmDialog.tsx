import React, { useEffect } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { AlertTriangle, ShieldAlert } from "lucide-react-native";
import { useMotion } from "@/context/MotionContext";
import { motionEasing, motionSpring } from "@/theme/motion";
import { colors, gradients, radius, shadows, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";
import { Button } from "./Button";

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = true,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { isReducedMotion } = useMotion();
  const scale = useSharedValue(0.94);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, {
        duration: 180,
        easing: motionEasing.calm,
      });
      scale.value = isReducedMotion ? 1 : withSpring(1, motionSpring.tactile);
    } else {
      opacity.value = 0;
      scale.value = 0.94;
    }
  }, [visible, isReducedMotion, scale, opacity]);

  const cardAnim = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: visible ? 1 : 0 }]}>
          <Pressable
            style={styles.backdropPress}
            onPress={loading ? undefined : onCancel}
          />
        </Animated.View>

        <Animated.View style={[styles.card, cardAnim]}>
          <LinearGradient
            pointerEvents="none"
            colors={gradients.specularRimStrong}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.topRim}
          />
          <View
            style={[
              styles.iconOrb,
              destructive ? styles.iconDanger : styles.iconDefault,
            ]}
          >
            {destructive ? (
              <AlertTriangle size={22} color={colors.roseBright} />
            ) : (
              <ShieldAlert size={22} color={colors.violetBright} />
            )}
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
          <View style={styles.actions}>
            <Button
              title={cancelLabel}
              variant="secondary"
              pill
              onPress={onCancel}
              disabled={loading}
              style={styles.btn}
            />
            <Button
              title={confirmLabel}
              variant={destructive ? "danger" : "primary"}
              pill
              onPress={onConfirm}
              loading={loading}
              style={styles.btn}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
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
  card: {
    width: "100%",
    maxWidth: 356,
    backgroundColor: "#0D1426",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    padding: spacing.xl,
    alignItems: "center",
    gap: 10,
    overflow: "hidden",
    ...shadows.dock,
  },
  topRim: {
    position: "absolute",
    top: 0,
    left: 24,
    right: 24,
    height: 1,
  },
  iconOrb: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  iconDanger: {
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.30)",
  },
  iconDefault: {
    backgroundColor: colors.violetSoft,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: colors.textPrimary,
    textAlign: "center",
    letterSpacing: -0.3,
  },
  description: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
    width: "100%",
  },
  btn: {
    flex: 1,
  },
});
