import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  LinearTransition,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Bell, BellRing, Check, CheckCheck, RefreshCw } from "lucide-react-native";
import type { AppNotification } from "@/types";
import {
  AppHeader,
  Badge,
  EmptyState,
  GlassDivider,
  GlassSurface,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SyncBadge,
} from "@/components/ui";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  getNotificationPermissionGranted,
  requestNotificationPermission,
} from "@/lib/notifications";
import { formatShortDate, getDateKeyInTimeZone } from "@/lib/date-utils";
import { enterSection, haptic, motionSpring } from "@/theme/motion";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

function mapWebUrlToMobileRoute(url: string) {
  if (url.startsWith("/tasks")) return "/(tabs)/tasks";
  if (url.startsWith("/timetable")) return "/(tabs)/timetable";
  if (url.startsWith("/focus")) return "/(tabs)/focus";
  if (url.startsWith("/exams")) return "/exams";
  if (url.startsWith("/analytics")) return "/analytics";
  if (url.startsWith("/settings")) return "/settings";
  if (url.startsWith("/vault")) return "/vault";
  return "/(tabs)";
}

function NotificationRow({
  item,
  dateLabel,
  onOpen,
  onMarkRead,
}: {
  item: AppNotification;
  dateLabel: string;
  onOpen: () => void;
  onMarkRead: () => void;
}) {
  const tx = useSharedValue(0);

  const pan = Gesture.Pan()
    .enabled(!item.isRead)
    .activeOffsetX([18, 999])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      tx.value = Math.max(0, Math.min(96, e.translationX));
    })
    .onEnd((e) => {
      if (e.translationX > 64) {
        runOnJS(haptic.tick)();
        runOnJS(onMarkRead)();
      }
      tx.value = withSpring(0, motionSpring.tactile);
    });

  const fgStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
  }));

  const bgStyle = useAnimatedStyle(() => ({
    opacity: tx.value > 6 ? Math.min(1, tx.value / 64) : 0,
  }));

  return (
    <View style={styles.rowWrap}>
      {!item.isRead ? (
        <Animated.View style={[styles.readReveal, bgStyle]}>
          <Check size={16} color={colors.cyan} strokeWidth={2.5} />
          <Text style={styles.readRevealTxt}>Mark read</Text>
        </Animated.View>
      ) : null}

      <GestureDetector gesture={pan}>
        <Animated.View style={fgStyle}>
          <Pressable
            onPress={onOpen}
            style={({ pressed }) => [
              styles.row,
              item.isRead && styles.rowRead,
              pressed && { opacity: 0.78 },
            ]}
          >
            <View style={styles.dotCol}>
              {!item.isRead ? (
                <View style={styles.unreadDot} />
              ) : (
                <View style={styles.readDotPlaceholder} />
              )}
            </View>
            <View style={styles.rowContent}>
              <View style={styles.rowTop}>
                {item.category === "institute" ? (
                  <SyncBadge compact label="Institute" />
                ) : (
                  <Badge
                    label={item.category.toUpperCase()}
                    variant={
                      item.category === "exam"
                        ? "amber"
                        : item.category === "homework"
                          ? "violet"
                          : "neutral"
                    }
                  />
                )}
                <Text style={styles.dateText}>{dateLabel}</Text>
              </View>
              <Text style={[styles.notifTitle, !item.isRead && styles.notifTitleUnread]}>
                {item.title}
              </Text>
              <Text style={styles.notifBody}>{item.body}</Text>
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export default function NotificationsScreen() {
  const { isReducedMotion } = useMotion();
  const {
    notifications,
    unreadCount,
    timeZone,
    refreshing,
    refreshWorkspace,
    markNotificationReadOptimistic,
    markAllNotificationsReadOptimistic,
    resyncSmartReminders,
  } = useWorkspace();
  const { showToast } = useToast();

  const [permGranted, setPermGranted] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    getNotificationPermissionGranted().then(setPermGranted).catch(() => undefined);
  }, []);

  const todayKey = getDateKeyInTimeZone(new Date(), timeZone);

  const grouped = useMemo(() => {
    const today: AppNotification[] = [];
    const earlier: AppNotification[] = [];
    for (const n of notifications) {
      const k = getDateKeyInTimeZone(new Date(n.createdAt), timeZone);
      if (k === todayKey) today.push(n);
      else earlier.push(n);
    }
    return { today, earlier };
  }, [notifications, timeZone, todayKey]);

  const handleEnableOrSync = async () => {
    setSyncing(true);
    try {
      const ok = permGranted ? true : await requestNotificationPermission();
      setPermGranted(ok);
      if (!ok) {
        showToast("Allow notifications in Android Settings to get alerts.", "error");
        return;
      }
      const count = await resyncSmartReminders();
      showToast(
        count > 0
          ? `Scheduled ${count} smart reminder${count === 1 ? "" : "s"}`
          : "All caught up — no reminders left for today.",
        "success",
      );
    } finally {
      setSyncing(false);
    }
  };

  const renderGroup = (label: string, items: AppNotification[]) => {
    if (items.length === 0) return null;
    return (
      <View style={styles.group}>
        <Text style={styles.groupLabel}>{label}</Text>
        <View style={styles.list}>
          {items.map((n, idx) => {
            const dKey = getDateKeyInTimeZone(new Date(n.createdAt), timeZone);
            return (
              <Animated.View key={n.id} layout={LinearTransition.duration(220)}>
                <NotificationRow
                  item={n}
                  dateLabel={dKey === todayKey ? "Today" : formatShortDate(dKey)}
                  onMarkRead={() => markNotificationReadOptimistic(n.id)}
                  onOpen={() => {
                    if (!n.isRead) markNotificationReadOptimistic(n.id);
                    router.push(mapWebUrlToMobileRoute(n.url));
                  }}
                />
                {idx < items.length - 1 ? <GlassDivider inset={20} /> : null}
              </Animated.View>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <Screen
      scroll
      provideBlurTarget
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="INBOX"
          title="Notifications"
          subtitle={unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
          rightSlot={
            unreadCount > 0 ? (
              <SecondaryButton
                title="Read all"
                pill
                size="sm"
                icon={<CheckCheck size={14} color={colors.cyan} />}
                onPress={() => markAllNotificationsReadOptimistic()}
              />
            ) : null
          }
        />
      }
    >
      <Animated.View entering={enterSection(0, isReducedMotion)}>
        <GlassSurface
          material={permGranted ? "emerald" : "aurora"}
          borderRadius={radius.xl}
          blurIntensity={0}
          contentStyle={styles.permInner}
        >
          <View style={styles.permTop}>
            <BellRing
              size={19}
              color={permGranted ? colors.emeraldBright : colors.cyan}
            />
            <View style={styles.flex1}>
              <Text style={styles.permTitle}>
                {permGranted ? "Android Smart Alerts Active" : "Enable Smart Alerts"}
              </Text>
              <Text style={styles.permSub}>
                Local alarms for classes, exams, overdue tasks, and evening study goals.
              </Text>
            </View>
          </View>
          {permGranted ? (
            <SecondaryButton
              title="Sync Today's Reminders"
              pill
              size="sm"
              loading={syncing}
              icon={<RefreshCw size={14} color={colors.emeraldBright} />}
              onPress={handleEnableOrSync}
            />
          ) : (
            <PrimaryButton
              title="Allow Notifications"
              pill
              size="sm"
              loading={syncing}
              icon={<Bell size={14} color="#FFFFFF" />}
              onPress={handleEnableOrSync}
            />
          )}
        </GlassSurface>
      </Animated.View>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell size={24} color={colors.violetBright} />}
          title="No alerts yet"
          description="Coaching notices, homework alerts, and smart reminders will appear here."
        />
      ) : (
        <>
          {unreadCount > 0 ? (
            <Text style={styles.gestureHint}>Swipe right on unread alerts to mark read</Text>
          ) : null}
          {renderGroup("TODAY", grouped.today)}
          {renderGroup("EARLIER", grouped.earlier)}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  permInner: { padding: spacing.lg, gap: 12 },
  permTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  flex1: { flex: 1 },
  permTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  permSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
    marginTop: 2,
  },
  gestureHint: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    color: colors.textSubtle,
  },
  group: { gap: 8 },
  groupLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSubtle,
    letterSpacing: 1.25,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  rowWrap: { position: "relative", overflow: "hidden", backgroundColor: colors.canvas },
  readReveal: {
    position: "absolute",
    top: 2,
    bottom: 2,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 14,
    backgroundColor: "rgba(103, 232, 249, 0.12)",
  },
  readRevealTxt: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12,
    color: colors.cyan,
  },
  row: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 14,
    backgroundColor: colors.canvas,
  },
  rowRead: { opacity: 0.72 },
  dotCol: { width: 12, paddingTop: 7, alignItems: "center" },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.cyan,
  },
  readDotPlaceholder: { width: 7, height: 7 },
  rowContent: { flex: 1, gap: 4 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  dateText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    color: colors.textSubtle,
    fontVariant: ["tabular-nums"],
  },
  notifTitle: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 14.5,
    color: colors.textSecondary,
  },
  notifTitleUnread: {
    fontFamily: FONT_FAMILY.semiBold,
    color: colors.textPrimary,
  },
  notifBody: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
  },
});
