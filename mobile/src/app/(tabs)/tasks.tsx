import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import Animated, { LinearTransition } from "react-native-reanimated";
import {
  Calendar,
  CheckCircle2,
  Plus,
  Search,
} from "lucide-react-native";
import {
  BottomSheet,
  Chip,
  ConfirmDialog,
  EmptyState,
  GlassDivider,
  GlassInput,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SegmentedRail,
  Toggle,
} from "@/components/ui";
import { SwipeableTaskRow } from "@/components/features/tasks/SwipeableTaskRow";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { createTask, deleteTask, updateTask } from "@/lib/api";
import { DAYS_OF_WEEK, TASK_PRIORITIES } from "@/lib/constants";
import { formatShortDate, getDateKeyInTimeZone } from "@/lib/date-utils";
import {
  isRecurringTask,
  isTaskCompletedOnDate,
  isTaskScheduledOnDay,
} from "@/lib/tasks-logic";
import type { StudyTask, TaskPriority } from "@/types";
import { enterSection, haptic } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

type StatusFilter = "all" | "pending" | "coaching" | "completed";

export default function TasksScreen() {
  const { user } = useAuth();
  const { isReducedMotion } = useMotion();
  const {
    tasks,
    subjects,
    analytics,
    timeZone,
    refreshing,
    refreshWorkspace,
    toggleTaskOptimistic,
  } = useWorkspace();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<StatusFilter>("all");
  const [routinesOnly, setRoutinesOnly] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<StudyTask | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [isRoutine, setIsRoutine] = useState(false);
  const [repeatDays, setRepeatDays] = useState<number[]>([0, 1, 2, 3, 4, 5]);
  const [dueDate, setDueDate] = useState<string>("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<StudyTask | null>(null);
  const [deleting, setDeleting] = useState(false);

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const counts = useMemo(() => {
    let pending = 0;
    let coaching = 0;
    let done = 0;
    for (const t of tasks) {
      if (t.broadcastId) coaching += 1;
      if (isTaskCompletedOnDate(t, analytics.todayKey)) done += 1;
      else if (!isRecurringTask(t.repeatDays) || isTaskScheduledOnDay(t.repeatDays, analytics.todayMondayIdx)) {
        pending += 1;
      }
    }
    return { all: tasks.length, pending, coaching, done };
  }, [tasks, analytics.todayKey, analytics.todayMondayIdx]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (subjectFilter !== "all" && task.subjectId !== subjectFilter) return false;
      const recurring = isRecurringTask(task.repeatDays);
      if (routinesOnly && !recurring) return false;
      if (
        q &&
        !task.title.toLowerCase().includes(q) &&
        !task.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      const done = isTaskCompletedOnDate(task, analytics.todayKey);
      if (filter === "pending") {
        if (done) return false;
        if (recurring && !isTaskScheduledOnDay(task.repeatDays, analytics.todayMondayIdx)) {
          return false;
        }
      } else if (filter === "completed") {
        if (!done) return false;
      } else if (filter === "coaching") {
        if (!task.broadcastId) return false;
      }
      return true;
    });
  }, [tasks, filter, routinesOnly, subjectFilter, search, analytics.todayKey, analytics.todayMondayIdx]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setSubjectId(null);
    setPriority("medium");
    setIsRoutine(false);
    setRepeatDays([0, 1, 2, 3, 4, 5]);
    setDueDate(analytics.todayKey);
    setFormError(null);
    setSheetOpen(true);
  };

  const openEdit = (task: StudyTask) => {
    if (task.broadcastId) {
      showToast("Coaching-synced homework is managed by your teacher.", "info");
      return;
    }
    setEditing(task);
    setTitle(task.title);
    setDescription(task.description);
    setSubjectId(task.subjectId);
    setPriority(task.priority);
    const recurring = isRecurringTask(task.repeatDays);
    setIsRoutine(recurring);
    setRepeatDays(recurring ? [...(task.repeatDays ?? [])] : [0, 1, 2, 3, 4, 5]);
    setDueDate(task.dueDate ?? "");
    setFormError(null);
    setSheetOpen(true);
  };

  const toggleDay = (idx: number) => {
    haptic.tick();
    setRepeatDays((prev) =>
      prev.includes(idx)
        ? prev.filter((d) => d !== idx)
        : [...prev, idx].sort((a, b) => a - b),
    );
  };

  const handleSave = async () => {
    if (!user) return;
    setFormError(null);
    if (isRoutine && repeatDays.length === 0) {
      setFormError("Pick at least one weekday for your recurring routine.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title,
        description,
        subjectId,
        priority,
        dueDate: isRoutine ? null : dueDate || null,
        repeatDays: isRoutine ? repeatDays : null,
        status: editing ? editing.status : ("pending" as const),
        todayKey: analytics.todayKey,
      };
      const res = editing
        ? await updateTask(user.id, editing.id, payload)
        : await createTask(user.id, payload);
      if (!res.success) {
        setFormError(res.error ?? "Unable to save task.");
        return;
      }
      setSheetOpen(false);
      await refreshWorkspace({ silent: true });
      showToast(editing ? "Task updated" : "Task created", "success");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteTask(user.id, deleteTarget.id);
      if (!res.success) {
        showToast(res.error ?? "Could not delete task.", "error");
        return;
      }
      setDeleteTarget(null);
      await refreshWorkspace({ silent: true });
      showToast("Task deleted", "info");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen
      scroll
      provideBlurTarget
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      bottomInsetSpace={spacing.dockClearance + 12}
      contentContainerStyle={styles.content}
    >
      <Animated.View entering={enterSection(0, isReducedMotion)} style={styles.headerRow}>
        <View style={styles.flex1}>
          <Text style={styles.overline}>QUEUE</Text>
          <Text style={styles.title}>Tasks</Text>
          <Text style={styles.subtitle}>
            {analytics.pendingTasksCount} pending · {analytics.completedTasksCount} done today
          </Text>
        </View>
        <PrimaryButton
          title="New"
          pill
          size="sm"
          icon={<Plus size={15} color="#FFFFFF" strokeWidth={2.4} />}
          onPress={openCreate}
        />
      </Animated.View>

      <Animated.View entering={enterSection(1, isReducedMotion)} style={styles.controlsWrap}>
        <GlassInput
          placeholder="Search tasks or coaching homework..."
          value={search}
          onChangeText={setSearch}
          leftIcon={<Search size={16} color={colors.textSubtle} />}
        />

        <SegmentedRail<StatusFilter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "pending", label: "Today", count: counts.pending },
            { value: "coaching", label: "Sync", count: counts.coaching },
            { value: "completed", label: "Done", count: counts.done },
          ]}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <Chip
            label="Routines"
            selected={routinesOnly}
            onPress={() => setRoutinesOnly((v) => !v)}
          />
          <Chip
            label="All Subjects"
            selected={subjectFilter === "all"}
            onPress={() => setSubjectFilter("all")}
          />
          {subjects.map((sub) => (
            <Chip
              key={sub.id}
              label={sub.name}
              dotColor={SUBJECT_PALETTES[sub.color].hex}
              selected={subjectFilter === sub.id}
              onPress={() => setSubjectFilter(sub.id)}
            />
          ))}
        </ScrollView>
      </Animated.View>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 size={24} color={colors.violetBright} />}
          title="No matching tasks"
          description="Swipe right on any task to complete or left to remove. Add a task or daily habit anytime."
          actionLabel="Add Task"
          onAction={openCreate}
        />
      ) : (
        <View style={styles.list}>
          <Text style={styles.gestureHint}>
            Swipe right to complete · Swipe left to delete
          </Text>
          {filteredTasks.map((task, idx) => (
            <Animated.View key={task.id} layout={LinearTransition.duration(220)}>
              <SwipeableTaskRow
                task={task}
                subject={task.subjectId ? subjectById.get(task.subjectId) ?? null : null}
                todayKey={analytics.todayKey}
                todayMondayIdx={analytics.todayMondayIdx}
                onToggle={async (t, nextDone) => {
                  const res = await toggleTaskOptimistic(
                    t,
                    nextDone ? "completed" : "pending",
                  );
                  if (!res.success && res.error) showToast(res.error, "error");
                }}
                onEdit={openEdit}
                onDelete={(t) => setDeleteTarget(t)}
              />
              {idx < filteredTasks.length - 1 ? <GlassDivider inset={34} /> : null}
            </Animated.View>
          ))}
        </View>
      )}

      {/* Add / Edit Task Sheet */}
      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? "Edit Task" : "New Task or Routine"}
        subtitle={
          isRoutine
            ? "Resets automatically every midnight"
            : "One-time assignment with optional due date"
        }
        footer={
          <PrimaryButton
            title={editing ? "Save Changes" : "Create Task"}
            pill
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <GlassInput
          label="Title"
          placeholder="Solve Electrostatics Exercise 2"
          value={title}
          onChangeText={setTitle}
        />
        <GlassInput
          label="Notes (Optional)"
          placeholder="Questions 1–20, skip proofs..."
          value={description}
          onChangeText={setDescription}
          multiline
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Priority</Text>
          <View style={styles.wrapRow}>
            {TASK_PRIORITIES.map((p) => (
              <Chip
                key={p.value}
                label={p.label}
                selected={priority === p.value}
                onPress={() => setPriority(p.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Subject</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            <Chip
              label="General"
              selected={subjectId === null}
              onPress={() => setSubjectId(null)}
            />
            {subjects.map((sub) => (
              <Chip
                key={sub.id}
                label={sub.name}
                dotColor={SUBJECT_PALETTES[sub.color].hex}
                selected={subjectId === sub.id}
                onPress={() => setSubjectId(sub.id)}
              />
            ))}
          </ScrollView>
        </View>

        <View style={styles.switchRow}>
          <View style={styles.flex1}>
            <Text style={styles.fieldLabel}>Recurring Routine</Text>
            <Text style={styles.switchHint}>
              Repeats on selected days & stays safe from bulk clear.
            </Text>
          </View>
          <Toggle
            value={isRoutine}
            onValueChange={setIsRoutine}
            accessibilityLabel="Recurring routine"
          />
        </View>

        {isRoutine ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Repeat Days</Text>
            <View style={styles.daysRow}>
              {DAYS_OF_WEEK.map((d) => {
                const selected = repeatDays.includes(d.index);
                return (
                  <Pressable
                    key={d.index}
                    onPress={() => toggleDay(d.index)}
                    style={[styles.dayBtn, selected && styles.dayBtnActive]}
                  >
                    <Text
                      style={[
                        styles.dayBtnText,
                        selected && styles.dayBtnTextActive,
                      ]}
                    >
                      {d.short}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.wrapRow}>
              <Chip
                label="Every Day"
                selected={repeatDays.length === 7}
                onPress={() => setRepeatDays([0, 1, 2, 3, 4, 5, 6])}
              />
              <Chip
                label="Mon–Sat"
                selected={repeatDays.length === 6 && !repeatDays.includes(6)}
                onPress={() => setRepeatDays([0, 1, 2, 3, 4, 5])}
              />
              <Chip
                label="Mon–Fri"
                selected={
                  repeatDays.length === 5 &&
                  repeatDays[0] === 0 &&
                  repeatDays[4] === 4
                }
                onPress={() => setRepeatDays([0, 1, 2, 3, 4])}
              />
            </View>
          </View>
        ) : (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Due Date (Optional)</Text>
            <View style={styles.dateRow}>
              <SecondaryButton
                title={dueDate ? formatShortDate(dueDate) : "Pick Due Date"}
                pill
                icon={<Calendar size={15} color={colors.cyan} />}
                onPress={() => setShowDatePicker(true)}
                style={styles.flex1}
              />
              {dueDate ? (
                <SecondaryButton
                  title="Clear"
                  pill
                  onPress={() => setDueDate("")}
                />
              ) : null}
            </View>
            {showDatePicker ? (
              <DateTimePicker
                value={dueDate ? new Date(`${dueDate}T12:00:00Z`) : new Date()}
                mode="date"
                display={Platform.OS === "android" ? "calendar" : "spinner"}
                onChange={(_e, selectedDate) => {
                  setShowDatePicker(false);
                  if (selectedDate) {
                    setDueDate(getDateKeyInTimeZone(selectedDate, timeZone));
                  }
                }}
              />
            ) : null}
          </View>
        )}

        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
      </BottomSheet>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete task?"
        description={`Remove "${deleteTarget?.title ?? ""}" permanently?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xs },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  flex1: { flex: 1 },
  overline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.cyan,
    letterSpacing: 1.3,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 28,
    lineHeight: 33,
    color: colors.textPrimary,
    letterSpacing: -0.7,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  controlsWrap: { gap: 12 },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  gestureHint: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    color: colors.textSubtle,
    marginBottom: 4,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
    paddingTop: 8,
  },
  fieldGroup: { gap: 8 },
  fieldLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(255,255,255,0.035)",
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 13,
  },
  switchHint: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  daysRow: { flexDirection: "row", justifyContent: "space-between", gap: 5 },
  dayBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceInput,
    alignItems: "center",
    justifyContent: "center",
  },
  dayBtnActive: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.violetSoft,
  },
  dayBtnText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11,
    color: colors.textMuted,
  },
  dayBtnTextActive: { color: colors.textPrimary },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  formError: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.roseBright,
  },
});
