import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Lock,
  Repeat,
  Trash2,
} from "lucide-react-native";
import type { StudySubject, StudyTask } from "@/types";
import { SyncBadge } from "@/components/ui";
import {
  formatRepeatDaysLabel,
  formatShortDate,
  getNextScheduledDayLabel,
} from "@/lib/date-utils";
import {
  isRecurringTask,
  isTaskCompletedOnDate,
  isTaskOverdue,
  isTaskScheduledOnDay,
} from "@/lib/tasks-logic";
import { haptic, motionSpring } from "@/theme/motion";
import { colors, radius } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

interface SwipeableTaskRowProps {
  task: StudyTask;
  subject: StudySubject | null;
  todayKey: string;
  todayMondayIdx: number;
  onToggle: (task: StudyTask, nextDone: boolean) => void;
  onEdit: (task: StudyTask) => void;
  onDelete: (task: StudyTask) => void;
}

const SWIPE_THRESHOLD = 72;

const PRIORITY_COLOR: Record<StudyTask["priority"], string> = {
  high: colors.roseBright,
  medium: colors.amberBright,
  low: colors.emeraldBright,
};

export function SwipeableTaskRow({
  task,
  subject,
  todayKey,
  todayMondayIdx,
  onToggle,
  onEdit,
  onDelete,
}: SwipeableTaskRowProps) {
  const translateX = useSharedValue(0);
  const crossedRight = useSharedValue(false);
  const crossedLeft = useSharedValue(false);

  const recurring = isRecurringTask(task.repeatDays);
  const done = isTaskCompletedOnDate(task, todayKey);
  const scheduledToday = isTaskScheduledOnDay(task.repeatDays, todayMondayIdx);
  const overdue = isTaskOverdue(task, todayKey);
  const isCoaching = Boolean(task.broadcastId);
  const offDayLocked = recurring && !scheduledToday && !done;
  const nextDay = offDayLocked
    ? getNextScheduledDayLabel(task.repeatDays, todayMondayIdx)
    : null;

  const pan = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      if (offDayLocked && e.translationX > 0) {
        translateX.value = e.translationX * 0.15;
        return;
      }
      if (isCoaching && e.translationX < 0) {
        translateX.value = e.translationX * 0.15;
        return;
      }
      const clamped = Math.max(-110, Math.min(110, e.translationX));
      translateX.value = clamped;

      if (clamped >= SWIPE_THRESHOLD && !crossedRight.value) {
        crossedRight.value = true;
        runOnJS(haptic.tap)();
      } else if (clamped < SWIPE_THRESHOLD && crossedRight.value) {
        crossedRight.value = false;
      }

      if (clamped <= -SWIPE_THRESHOLD && !crossedLeft.value) {
        crossedLeft.value = true;
        runOnJS(haptic.tap)();
      } else if (clamped > -SWIPE_THRESHOLD && crossedLeft.value) {
        crossedLeft.value = false;
      }
    })
    .onEnd((e) => {
      const tx = e.translationX;
      crossedRight.value = false;
      crossedLeft.value = false;

      if (tx >= SWIPE_THRESHOLD && !offDayLocked) {
        runOnJS(haptic.success)();
        runOnJS(onToggle)(task, !done);
      } else if (tx <= -SWIPE_THRESHOLD && !isCoaching) {
        runOnJS(haptic.press)();
        runOnJS(onDelete)(task);
      }
      translateX.value = withSpring(0, motionSpring.tactile);
    });

  const fgStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const completeBgStyle = useAnimatedStyle(() => ({
    opacity: translateX.value > 8 ? Math.min(1, translateX.value / SWIPE_THRESHOLD) : 0,
  }));

  const deleteBgStyle = useAnimatedStyle(() => ({
    opacity: translateX.value < -8 ? Math.min(1, -translateX.value / SWIPE_THRESHOLD) : 0,
  }));

  const metaParts: string[] = [];
  if (subject) metaParts.push(subject.name);
  if (recurring) {
    metaParts.push(
      offDayLocked && nextDay
        ? `Next: ${nextDay}`
        : formatRepeatDaysLabel(task.repeatDays),
    );
  } else if (task.dueDate) {
    metaParts.push(
      overdue
        ? `Overdue · ${formatShortDate(task.dueDate)}`
        : formatShortDate(task.dueDate),
    );
  }

  return (
    <View style={styles.wrap}>
      {/* Left emerald reveal (swipe right to toggle complete) */}
      <Animated.View style={[styles.bgLeft, completeBgStyle]}>
        <Check size={18} color={colors.emeraldBright} strokeWidth={2.6} />
        <Text style={styles.bgLeftText}>{done ? "Undo" : "Done"}</Text>
      </Animated.View>

      {/* Right rose reveal (swipe left to delete) */}
      {!isCoaching ? (
        <Animated.View style={[styles.bgRight, deleteBgStyle]}>
          <Text style={styles.bgRightText}>Delete</Text>
          <Trash2 size={17} color={colors.roseBright} />
        </Animated.View>
      ) : null}

      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            styles.row,
            offDayLocked && styles.rowMuted,
            fgStyle,
          ]}
        >
          <Pressable
            disabled={offDayLocked}
            onPress={() => {
              if (!done) haptic.success();
              else haptic.tick();
              onToggle(task, !done);
            }}
            hitSlop={10}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done, disabled: offDayLocked }}
            accessibilityLabel={`Mark ${task.title} ${done ? "pending" : "completed"}`}
          >
            {done ? (
              <CheckCircle2 size={22} color={colors.emeraldBright} />
            ) : offDayLocked ? (
              <Circle size={22} color="rgba(148,163,184,0.3)" />
            ) : (
              <Circle
                size={22}
                color={overdue ? colors.roseBright : "rgba(255,255,255,0.28)"}
                strokeWidth={1.8}
              />
            )}
          </Pressable>

          <Pressable style={styles.body} onPress={() => onEdit(task)}>
            <View style={styles.titleLine}>
              <Text
                numberOfLines={2}
                style={[styles.title, done && styles.titleDone]}
              >
                {task.title}
              </Text>
              {isCoaching ? (
                <SyncBadge
                  compact
                  label={task.instituteName ? task.instituteName : "Locked"}
                />
              ) : null}
            </View>

            {task.description ? (
              <Text numberOfLines={1} style={styles.desc}>
                {task.description}
              </Text>
            ) : null}

            <View style={styles.metaLine}>
              {recurring ? (
                <Repeat size={11} color={colors.violetBright} />
              ) : task.dueDate ? (
                <Calendar
                  size={11}
                  color={overdue ? colors.roseBright : colors.textSubtle}
                />
              ) : null}
              <Text
                numberOfLines={1}
                style={[styles.meta, overdue && styles.metaOverdue]}
              >
                {metaParts.length > 0 ? metaParts.join(" · ") : "General"}
              </Text>
              {isCoaching ? (
                <Lock size={10} color={colors.cyan} />
              ) : null}
            </View>
          </Pressable>

          <View
            style={[
              styles.priorityDot,
              { backgroundColor: PRIORITY_COLOR[task.priority] },
            ]}
            accessibilityLabel={`${task.priority} priority`}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: colors.canvas,
  },
  bgLeft: {
    position: "absolute",
    top: 2,
    bottom: 2,
    left: 0,
    right: 0,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderRadius: radius.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 18,
    gap: 8,
  },
  bgLeftText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13,
    color: colors.emeraldBright,
  },
  bgRight: {
    position: "absolute",
    top: 2,
    bottom: 2,
    left: 0,
    right: 0,
    backgroundColor: "rgba(244, 63, 94, 0.16)",
    borderRadius: radius.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingRight: 18,
    gap: 8,
  },
  bgRightText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 13,
    color: colors.roseBright,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 2,
    backgroundColor: colors.canvas,
  },
  rowMuted: {
    opacity: 0.62,
  },
  body: {
    flex: 1,
    gap: 3,
  },
  titleLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  title: {
    flexShrink: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 15,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  titleDone: {
    textDecorationLine: "line-through",
    color: colors.textSubtle,
  },
  desc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
  },
  metaLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 1,
  },
  meta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textSubtle,
    fontVariant: ["tabular-nums"],
  },
  metaOverdue: {
    color: colors.roseBright,
    fontFamily: FONT_FAMILY.medium,
  },
  priorityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 4,
  },
});
