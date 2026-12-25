import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react-native";
import { haptic, motionEasing } from "@/theme/motion";
import { colors, gradients, radius, shadows, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const AUTO_DISMISS_MS = 3400;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "success") => {
      const id = nextIdRef.current++;
      if (tone === "error") {
        haptic.error();
      } else if (tone === "success") {
        haptic.success();
      } else {
        haptic.tick();
      }

      setToasts((prev) => {
        const next = [...prev, { id, message, tone }];
        if (next.length > 2) {
          const evicted = next.slice(0, next.length - 2);
          for (const e of evicted) {
            const t = timersRef.current.get(e.id);
            if (t) {
              clearTimeout(t);
              timersRef.current.delete(e.id);
            }
          }
          return next.slice(-2);
        }
        return next;
      });

      const timer = setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View
        pointerEvents="box-none"
        style={[styles.host, { top: Math.max(insets.top, 12) + 8 }]}
      >
        {toasts.map((item) => {
          const accent =
            item.tone === "error"
              ? colors.roseBright
              : item.tone === "info"
                ? colors.cyan
                : colors.emeraldBright;
          const borderColor =
            item.tone === "error"
              ? "rgba(244, 63, 94, 0.36)"
              : item.tone === "info"
                ? "rgba(103, 232, 249, 0.32)"
                : "rgba(16, 185, 129, 0.34)";

          return (
            <Animated.View
              key={item.id}
              entering={FadeInUp.duration(260).easing(motionEasing.calm)}
              exiting={FadeOutUp.duration(200).easing(motionEasing.exit)}
              layout={LinearTransition.duration(220)}
            >
              <Pressable
                onPress={() => dismiss(item.id)}
                accessibilityRole="alert"
                style={[styles.toast, { borderColor }]}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={gradients.specularRim}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.topRim}
                />
                <View style={[styles.iconPill, { backgroundColor: `${accent}1A` }]}>
                  {item.tone === "error" ? (
                    <AlertCircle size={15} color={accent} />
                  ) : item.tone === "info" ? (
                    <Info size={15} color={accent} />
                  ) : (
                    <CheckCircle2 size={15} color={accent} />
                  )}
                </View>
                <Text style={styles.text} numberOfLines={3}>
                  {item.message}
                </Text>
                <X size={14} color={colors.textSubtle} />
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    gap: 8,
    zIndex: 999,
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(11, 16, 30, 0.94)",
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 14,
    overflow: "hidden",
    ...shadows.dock,
  },
  topRim: {
    position: "absolute",
    top: 0,
    left: 20,
    right: 20,
    height: 1,
  },
  iconPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    flex: 1,
    color: colors.textPrimary,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    lineHeight: 18,
  },
});
