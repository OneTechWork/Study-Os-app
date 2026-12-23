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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { colors, radius, shadows, spacing } from "@/theme/tokens";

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
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => undefined,
        );
      } else if (tone === "success") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => undefined,
        );
      }

      setToasts((prev) => {
        // Properly clear evicted toast timers (fixing web audit timer leak!)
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
          const borderColor =
            item.tone === "error"
              ? "rgba(244, 63, 94, 0.45)"
              : item.tone === "info"
                ? "rgba(34, 211, 238, 0.40)"
                : "rgba(16, 185, 129, 0.42)";
          return (
            <Pressable
              key={item.id}
              onPress={() => dismiss(item.id)}
              accessibilityRole="alert"
              style={[styles.toast, { borderColor }]}
            >
              {item.tone === "error" ? (
                <AlertCircle size={18} color={colors.roseBright} />
              ) : item.tone === "info" ? (
                <Info size={18} color={colors.cyan} />
              ) : (
                <CheckCircle2 size={18} color={colors.emeraldBright} />
              )}
              <Text style={styles.text} numberOfLines={3}>
                {item.message}
              </Text>
              <X size={15} color={colors.textSubtle} />
            </Pressable>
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
    backgroundColor: "rgba(11, 19, 43, 0.96)",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    ...shadows.card,
  },
  text: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
});
