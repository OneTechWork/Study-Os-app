import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated, { LinearTransition } from "react-native-reanimated";
import { CheckCircle2, Circle } from "lucide-react-native";
import type { StudySubject, StudyTask } from "@/types";
import { GlassDivider, SectionHeader, SyncBadge } from "@/components/ui";
import { formatShortDate } from "@/lib/date-utils";
import { isTaskCompletedOnDate } from "@/lib/tasks-logic";
import { haptic } from "@/theme/motion";
import { colors } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

interface PriorityTaskRowsProps {
  tasks: StudyTask[];
  subjectById: Map<string, StudySubject>;
  todayKey: string;
  onToggle: (task: StudyTask, nextDone: boolean) => void;
}

const PRIORITY_DOT: Record<StudyTask["priority"], string> = {
  high: colors.roseBright,
  medium: colors.amberBright,
  low: colors.emeraldBright,
};

export function PriorityTaskRows({
  tasks,
  subjectById,
  todayKey,
  onToggle,
}: PriorityTaskRowsProps) {
  const visible = tasks.slice(0, 4);

  return (
    <View style={styles.section}>
      <SectionHeader
        overline="FOCUS QUEUE"
        title="Priority Tasks"
        actionLabel="All Tasks"
        onAction={() => router.push("/(tabs)/tasks")}
      />

      {visible.length === 0 ? (
        <View style={styles.emptyWrap}>
          <CheckCircle2 size={16} color={colors.emeraldBright} />
          <Text style={styles.emptyText}>
            All caught up. Tap Smart Plan to schedule your next session.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {visible.map((task, idx) => {
            const sub = task.subjectId ? subjectById.get(task.subjectId) : null;
            const done = isTaskCompletedOnDate(task, todayKey);
            const isOverdue = !done && Boolean(task.dueDate && task.dueDate < todayKey);

            return (
              <Animated.View key={task.id} layout={LinearTransition.duration(220)}>
                <View style={styles.row}>
                  <Pressable
                    onPress={() => {
                      if (!done) haptic.success();
                      else haptic.tick();
                      onToggle(task, !done);
                    }}
                    hitSlop={10}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                    accessibilityLabel={`Mark ${task.title} ${done ? "incomplete" : "complete"}`}
                  >
                    {done ? (
                      <CheckCircle2 size={21} color={colors.emeraldBright} />
                    ) : (
                      <Circle size={21} color="rgba(255,255,255,0.28)" strokeWidth={1.8} />
                    )}
                  </Pressable>

                  <Pressable
                    style={styles.textWrap}
                    onPress={() => router.push("/(tabs)/tasks")}
                  >
                    <View style={styles.titleRow}>
                      <Text
                        numberOfLines={1}
                        style={[styles.title, done && styles.titleDone]}
                      >
                        {task.title}
                      </Text>
                      {task.broadcastId ? (
                        <SyncBadge compact label="HW" />
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[styles.meta, isOverdue && styles.metaOverdue]}
                    >
                      {sub ? sub.name : "General"}
                      {task.repeatDays?.length
                        ? " · Routine"
                        : task.dueDate
                          ? isOverdue
                            ? ` · Overdue (${formatShortDate(task.dueDate)})`
                            : ` · Due ${formatShortDate(task.dueDate)}`
                          : ""}
                    </Text>
                  </Pressable>

                  <View
                    style={[
                      styles.priorityDot,
                      { backgroundColor: PRIORITY_DOT[task.priority] },
                    ]}
                    accessibilityLabel={`${task.priority} priority`}
                  />
                </View>
                {idx < visible.length - 1 ? <GlassDivider inset={34} /> : null}
              </Animated.View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  emptyWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  emptyText: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  title: {
    flexShrink: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 14.5,
    color: colors.textPrimary,
  },
  titleDone: {
    textDecorationLine: "line-through",
    color: colors.textSubtle,
  },
  meta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  metaOverdue: {
    color: colors.roseBright,
  },
  priorityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    opacity: 0.9,
  },
});
