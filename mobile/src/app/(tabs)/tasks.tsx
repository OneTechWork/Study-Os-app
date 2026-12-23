import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Lock,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
} from "lucide-react-native";
import {
  Badge,
  BottomSheet,
  Button,
  Chip,
  ConfirmDialog,
  EmptyState,
  GlassCard,
  Input,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { createTask, deleteTask, updateTask } from "@/lib/api";
import { DAYS_OF_WEEK, TASK_PRIORITIES } from "@/lib/constants";
import {
  formatRepeatDaysLabel,
  formatShortDate,
  getDateKeyInTimeZone,
  getNextScheduledDayLabel,
} from "@/lib/date-utils";
import {
  isRecurringTask,
  isTaskCompletedOnDate,
  isTaskOverdue,
  isTaskScheduledOnDay,
} from "@/lib/tasks-logic";
import type { StudyTask, TaskPriority } from "@/types";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

type StatusFilter = "all" | "pending" | "completed" | "routines" | "coaching";

export default function TasksScreen() {
  const { user } = useAuth();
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

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (subjectFilter !== "all" && task.subjectId !== subjectFilter) {
        return false;
      }
      if (
        q &&
        !task.title.toLowerCase().includes(q) &&
        !task.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      const done = isTaskCompletedOnDate(task, analytics.todayKey);
      const recurring = isRecurringTask(task.repeatDays);
      if (filter === "pending") {
        if (done) return false;
        if (recurring && !isTaskScheduledOnDay(task.repeatDays, analytics.todayMondayIdx)) {
          return false;
        }
      } else if (filter === "completed") {
        if (!done) return false;
      } else if (filter === "routines") {
        if (!recurring) return false;
      } else if (filter === "coaching") {
        if (!task.broadcastId) return false;
      }
      return true;
    });
  }, [tasks, filter, subjectFilter, search, analytics.todayKey, analytics.todayMondayIdx]);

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
      showToast("Coaching tasks are locked by your teacher.", "info");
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
    setRepeatDays((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort((a, b) => a - b),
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
        status: editing
          ? editing.status
          : ("pending" as const),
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
      showToast(editing ? "Task updated!" : "Task created!", "success");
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
      showToast("Task deleted.", "info");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      bottomInsetSpace={112}
      contentContainerStyle={styles.content}
    >
      <View style={styles.headerRow}>
        <View style={styles.flex1}>
          <Text style={styles.title}>Tasks & Routines</Text>
          <Text style={styles.subtitle}>
            {analytics.pendingTasksCount} pending · {analytics.completedTasksCount} done today
          </Text>
        </View>
        <Button
          title="Add"
          size="sm"
          icon={<Plus size={16} color="#fff" />}
          onPress={openCreate}
        />
      </View>

      <Input
        placeholder="Search tasks or homework..."
        value={search}
        onChangeText={setSearch}
        leftIcon={<Search size={16} color={colors.textMuted} />}
      />

      {/* Status Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        {(
          [
            ["all", "All"],
            ["pending", "Pending"],
            ["completed", "Completed"],
            ["routines", "Routines"],
            ["coaching", "Coaching"],
          ] as Array<[StatusFilter, string]>
        ).map(([key, label]) => (
          <Chip
            key={key}
            label={label}
            selected={filter === key}
            onPress={() => setFilter(key)}
          />
        ))}
      </ScrollView>

      {/* Subject filter strip */}
      {subjects.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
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
      ) : null}

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 size={24} color={colors.violetBright} />}
          title="No matching tasks"
          description="Create a one-time assignment or a recurring daily study habit."
          actionLabel="Add Task"
          onAction={openCreate}
        />
      ) : (
        <View style={styles.list}>
          {filteredTasks.map((task) => {
            const sub = task.subjectId ? subjectById.get(task.subjectId) : null;
            const recurring = isRecurringTask(task.repeatDays);
            const done = isTaskCompletedOnDate(task, analytics.todayKey);
            const scheduledToday = isTaskScheduledOnDay(
              task.repeatDays,
              analytics.todayMondayIdx,
            );
            const overdue = isTaskOverdue(task, analytics.todayKey);
            const offDayLocked = recurring && !scheduledToday && !done;
            const nextDay = offDayLocked
              ? getNextScheduledDayLabel(task.repeatDays, analytics.todayMondayIdx)
              : null;

            return (
              <GlassCard
                key={task.id}
                variant={overdue ? "danger" : done ? "sub" : "default"}
                style={[styles.card, offDayLocked && { opacity: 0.72 }]}
              >
                <Pressable
                  disabled={offDayLocked}
                  onPress={async () => {
                    const res = await toggleTaskOptimistic(
                      task,
                      done ? "pending" : "completed",
                    );
                    if (!res.success && res.error) {
                      showToast(res.error, "error");
                    }
                  }}
                  hitSlop={10}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: done, disabled: offDayLocked }}
                  accessibilityLabel={`Mark ${task.title} ${done ? "pending" : "completed"}`}
                >
                  {done ? (
                    <CheckCircle2 size={24} color={colors.emeraldBright} />
                  ) : offDayLocked ? (
                    <Circle size={24} color="rgba(148,163,184,0.35)" />
                  ) : (
                    <Circle
                      size={24}
                      color={overdue ? colors.roseBright : colors.textSubtle}
                    />
                  )}
                </Pressable>

                <Pressable
                  style={styles.cardBody}
                  onPress={() => openEdit(task)}
                >
                  <Text
                    style={[styles.taskTitle, done && styles.doneText]}
                    numberOfLines={2}
                  >
                    {task.title}
                  </Text>
                  {task.description ? (
                    <Text style={styles.taskDesc} numberOfLines={2}>
                      {task.description}
                    </Text>
                  ) : null}
                  <View style={styles.metaRow}>
                    {sub ? (
                      <Badge
                        label={sub.name}
                        dotColor={SUBJECT_PALETTES[sub.color].hex}
                      />
                    ) : null}
                    <Badge
                      label={task.priority}
                      variant={
                        task.priority === "high"
                          ? "rose"
                          : task.priority === "low"
                            ? "emerald"
                            : "amber"
                      }
                    />
                    {recurring ? (
                      <Badge
                        label={
                          offDayLocked && nextDay
                            ? `Next: ${nextDay}`
                            : formatRepeatDaysLabel(task.repeatDays)
                        }
                        variant="violet"
                        icon={<Repeat size={10} color={colors.violetBright} />}
                      />
                    ) : task.dueDate ? (
                      <Badge
                        label={
                          overdue
                            ? `Overdue · ${formatShortDate(task.dueDate)}`
                            : formatShortDate(task.dueDate)
                        }
                        variant={overdue ? "rose" : "neutral"}
                        icon={
                          <Calendar
                            size={10}
                            color={overdue ? colors.roseBright : colors.textMuted}
                          />
                        }
                      />
                    ) : null}
                    {task.broadcastId ? (
                      <Badge
                        label={task.instituteName || "Coaching"}
                        variant="cyan"
                        icon={<Lock size={10} color={colors.cyan} />}
                      />
                    ) : null}
                  </View>
                </Pressable>

                {!task.broadcastId ? (
                  <View style={styles.rowActions}>
                    <Pressable onPress={() => openEdit(task)} hitSlop={8}>
                      <Pencil size={16} color={colors.textMuted} />
                    </Pressable>
                    <Pressable
                      onPress={() => setDeleteTarget(task)}
                      hitSlop={8}
                    >
                      <Trash2 size={16} color={colors.roseBright} />
                    </Pressable>
                  </View>
                ) : null}
              </GlassCard>
            );
          })}
        </View>
      )}

      {/* Create / Edit Task Bottom Sheet */}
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
          <Button
            title={editing ? "Save Changes" : "Create Task"}
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <Input
          label="Title"
          placeholder="Solve Electrostatics Exercise 2"
          value={title}
          onChangeText={setTitle}
        />
        <Input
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
            <Text style={styles.fieldLabel}>Recurring Daily/Weekly Routine</Text>
            <Text style={styles.switchHint}>
              Repeats on selected days & never gets deleted by bulk clear.
            </Text>
          </View>
          <Switch
            value={isRoutine}
            onValueChange={setIsRoutine}
            trackColor={{ false: "#1E293B", true: colors.violet }}
            thumbColor="#fff"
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
              <Button
                title={dueDate ? formatShortDate(dueDate) : "Pick Due Date"}
                variant="secondary"
                icon={<Calendar size={15} color={colors.cyan} />}
                onPress={() => setShowDatePicker(true)}
                style={styles.flex1}
              />
              {dueDate ? (
                <Button
                  title="Clear"
                  variant="ghost"
                  onPress={() => setDueDate("")}
                />
              ) : null}
            </View>
            {showDatePicker ? (
              <DateTimePicker
                value={
                  dueDate ? new Date(`${dueDate}T12:00:00Z`) : new Date()
                }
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
  content: { gap: spacing.md, paddingTop: spacing.md },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  flex1: { flex: 1 },
  title: { fontSize: 26, fontWeight: "800", color: colors.textPrimary, letterSpacing: -0.5 },
  subtitle: { fontSize: 12, color: colors.textMuted },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  list: { gap: 10 },
  card: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 },
  cardBody: { flex: 1, gap: 5 },
  taskTitle: { fontSize: 15, fontWeight: "700", color: colors.textPrimary, lineHeight: 20 },
  doneText: { textDecorationLine: "line-through", color: colors.textSubtle },
  taskDesc: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  rowActions: { gap: 14, paddingTop: 2 },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    padding: 12,
  },
  switchHint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  daysRow: { flexDirection: "row", justifyContent: "space-between", gap: 5 },
  dayBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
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
  dayBtnText: { fontSize: 11, fontWeight: "700", color: colors.textMuted },
  dayBtnTextActive: { color: colors.textPrimary },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  formError: { fontSize: 12, color: colors.roseBright, fontWeight: "600" },
});
