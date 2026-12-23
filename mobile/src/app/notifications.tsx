import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Bell, BellRing, CheckCheck, RefreshCw } from "lucide-react-native";
import {
  AppHeader,
  Badge,
  Button,
  EmptyState,
  GlassCard,
  Screen,
} from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  getNotificationPermissionGranted,
  requestNotificationPermission,
} from "@/lib/notifications";
import { formatShortDate, getDateKeyInTimeZone } from "@/lib/date-utils";
import { colors, spacing } from "@/theme/tokens";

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

export default function NotificationsScreen() {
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
          ? `Scheduled ${count} smart reminder${count === 1 ? "" : "s"} on this phone!`
          : "All caught up — no reminders left for today.",
        "success",
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      contentContainerStyle={styles.content}
    >
      <AppHeader
        title="Notifications"
        subtitle={
          unreadCount > 0 ? `${unreadCount} unread` : "All alerts caught up"
        }
        rightSlot={
          unreadCount > 0 ? (
            <Button
              title="Read all"
              size="sm"
              variant="secondary"
              icon={<CheckCheck size={14} color={colors.cyan} />}
              onPress={() => markAllNotificationsReadOptimistic()}
            />
          ) : null
        }
      />

      {/* Native Android Local Reminder Sync Card */}
      <GlassCard variant={permGranted ? "emerald" : "highlight"} style={styles.permCard}>
        <View style={styles.permTop}>
          <BellRing
            size={20}
            color={permGranted ? colors.emeraldBright : colors.cyan}
          />
          <View style={styles.flex1}>
            <Text style={styles.permTitle}>
              {permGranted
                ? "Phone Reminders Active"
                : "Enable Android Smart Alerts"}
            </Text>
            <Text style={styles.permSub}>
              Get local alarms for upcoming classes, exams, overdue tasks, and
              evening daily goals.
            </Text>
          </View>
        </View>
        <Button
          title={permGranted ? "Sync Today's Reminders" : "Allow Notifications"}
          size="sm"
          variant={permGranted ? "secondary" : "primary"}
          loading={syncing}
          icon={
            permGranted ? (
              <RefreshCw size={14} color={colors.emeraldBright} />
            ) : (
              <Bell size={14} color="#fff" />
            )
          }
          onPress={handleEnableOrSync}
        />
      </GlassCard>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell size={24} color={colors.violetBright} />}
          title="No alerts yet"
          description="Coaching notices, homework alerts, and smart reminders will appear here."
        />
      ) : (
        <View style={styles.list}>
          {notifications.map((n) => {
            const dKey = getDateKeyInTimeZone(new Date(n.createdAt), timeZone);
            return (
              <GlassCard
                key={n.id}
                variant={n.isRead ? "sub" : "highlight"}
                onPress={async () => {
                  if (!n.isRead) {
                    markNotificationReadOptimistic(n.id);
                  }
                  router.push(mapWebUrlToMobileRoute(n.url));
                }}
                style={styles.notifCard}
              >
                <View style={styles.notifHeader}>
                  <Badge
                    label={n.category.toUpperCase()}
                    variant={
                      n.category === "exam"
                        ? "amber"
                        : n.category === "homework"
                          ? "violet"
                          : n.category === "institute"
                            ? "cyan"
                            : "neutral"
                    }
                  />
                  <Text style={styles.dateText}>{formatShortDate(dKey)}</Text>
                  {!n.isRead ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.notifTitle}>{n.title}</Text>
                <Text style={styles.notifBody}>{n.body}</Text>
              </GlassCard>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  permCard: { gap: 12 },
  permTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  flex1: { flex: 1 },
  permTitle: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  permSub: { fontSize: 12, color: colors.textMuted, lineHeight: 17, marginTop: 2 },
  list: { gap: 8 },
  notifCard: { gap: 6 },
  notifHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  dateText: { fontSize: 11, color: colors.textSubtle, marginLeft: "auto" },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.cyan },
  notifTitle: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  notifBody: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
});
