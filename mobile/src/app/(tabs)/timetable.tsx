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
import { router } from "expo-router";
import {
  CalendarDays,
  Clock,
  Lock,
  MapPin,
  Pencil,
  Plus,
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
import {
  createTimetablePeriods,
  deleteTimetablePeriods,
  updateTimetablePeriods,
} from "@/lib/api";
import { DAYS_OF_WEEK } from "@/lib/constants";
import { formatTime12h, minutesToTimeHHMM, timeToMinutes } from "@/lib/date-utils";
import type { TimetablePeriod } from "@/types";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

function timeStringToDate(hhmm: string): Date {
  const [h, m] = (hhmm || "09:00").split(":").map(Number);
  const d = new Date();
  d.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

export default function TimetableScreen() {
  const { user, profile } = useAuth();
  const {
    timetable,
    subjects,
    analytics,
    refreshing,
    refreshWorkspace,
  } = useWorkspace();
  const { showToast } = useToast();

  const [selectedDay, setSelectedDay] = useState<"all" | number>(
    analytics.todayMondayIdx,
  );

  // Sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<TimetablePeriod | null>(null);
  const [applyToBatch, setApplyToBatch] = useState(true);
  const [subjectId, setSubjectId] = useState<string>("");
  const [days, setDays] = useState<number[]>([analytics.todayMondayIdx]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [topic, setTopic] = useState("");
  const [room, setRoom] = useState("");
  const [pickingTime, setPickingTime] = useState<"start" | "end" | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<TimetablePeriod | null>(null);
  const [deleteAllBatch, setDeleteAllBatch] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const batchDaysById = useMemo(() => {
    const map = new Map<string, TimetablePeriod[]>();
    for (const p of timetable) {
      if (!p.batchId) continue;
      const list = map.get(p.batchId) ?? [];
      list.push(p);
      map.set(p.batchId, list);
    }
    return map;
  }, [timetable]);

  const groupedSections = useMemo(() => {
    const targetDays =
      selectedDay === "all"
        ? DAYS_OF_WEEK.map((d) => d.index)
        : [selectedDay];
    return targetDays
      .map((dayIdx) => ({
        dayIdx,
        dayName: DAYS_OF_WEEK[dayIdx].full,
        isToday: dayIdx === analytics.todayMondayIdx,
        slots: timetable
          .filter((p) => p.dayOfWeek === dayIdx)
          .sort((a, b) => a.startTime.localeCompare(b.startTime)),
      }))
      .filter((sec) => selectedDay !== "all" || sec.slots.length > 0);
  }, [timetable, selectedDay, analytics.todayMondayIdx]);

  const openCreate = () => {
    if (subjects.length === 0) {
      showToast("Create a subject first before adding classes.", "info");
      router.push("/subjects");
      return;
    }
    const defaultMins = profile?.defaultPeriodMinutes ?? 60;
    setEditing(null);
    setApplyToBatch(true);
    setSubjectId(subjects[0].id);
    setDays(
      selectedDay === "all" ? [analytics.todayMondayIdx] : [selectedDay],
    );
    setStartTime("09:00");
    setEndTime(minutesToTimeHHMM(9 * 60 + defaultMins));
    setTopic("");
    setRoom("");
    setFormError(null);
    setSheetOpen(true);
  };

  const openEdit = (slot: TimetablePeriod) => {
    if (slot.instituteBatchId) {
      showToast("Coaching-synced classes are managed by your teacher.", "info");
      return;
    }
    setEditing(slot);
    const hasBatch = Boolean(slot.batchId);
    setApplyToBatch(hasBatch);
    setSubjectId(slot.subjectId);
    if (hasBatch && slot.batchId) {
      const peers = batchDaysById.get(slot.batchId) ?? [slot];
      setDays(peers.map((p) => p.dayOfWeek).sort((a, b) => a - b));
    } else {
      setDays([slot.dayOfWeek]);
    }
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setTopic(slot.topic);
    setRoom(slot.room);
    setFormError(null);
    setSheetOpen(true);
  };

  const toggleDay = (idx: number) => {
    setDays((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort((a, b) => a - b),
    );
  };

  const handleSave = async () => {
    if (!user) return;
    setFormError(null);
    if (!subjectId) {
      setFormError("Please select a subject.");
      return;
    }
    if (days.length === 0) {
      setFormError("Select at least one weekday.");
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setFormError("End time must be after start time.");
      return;
    }

    setSaving(true);
    try {
      const res = editing
        ? await updateTimetablePeriods(user.id, {
            periodId: editing.id,
            batchId: editing.batchId,
            applyToBatch: Boolean(editing.batchId) && applyToBatch,
            subjectId,
            daysOfWeek: applyToBatch ? days : [days[0]],
            startTime,
            endTime,
            topic,
            room,
          })
        : await createTimetablePeriods(user.id, {
            subjectId,
            daysOfWeek: days,
            startTime,
            endTime,
            topic,
            room,
          });

      if (!res.success) {
        setFormError(res.error ?? "Unable to save class.");
        return;
      }

      setSheetOpen(false);
      await refreshWorkspace({ silent: true });
      showToast(editing ? "Class updated!" : "Class added to schedule!", "success");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      const ids =
        deleteAllBatch && deleteTarget.batchId
          ? (batchDaysById.get(deleteTarget.batchId) ?? [deleteTarget]).map((p) => p.id)
          : [deleteTarget.id];
      const res = await deleteTimetablePeriods(user.id, ids);
      if (!res.success) {
        showToast(res.error ?? "Unable to delete class.", "error");
        return;
      }
      setDeleteTarget(null);
      await refreshWorkspace({ silent: true });
      showToast(ids.length > 1 ? `Removed ${ids.length} batch classes.` : "Class removed.", "info");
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
          <Text style={styles.title}>Weekly Schedule</Text>
          <Text style={styles.subtitle}>
            {timetable.length} total period{timetable.length === 1 ? "" : "s"}
          </Text>
        </View>
        <Button
          title="Add"
          size="sm"
          icon={<Plus size={16} color="#fff" />}
          onPress={openCreate}
        />
      </View>

      {/* Day Selector Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayStrip}
      >
        <Chip
          label="All Week"
          selected={selectedDay === "all"}
          onPress={() => setSelectedDay("all")}
        />
        {DAYS_OF_WEEK.map((d) => {
          const isToday = d.index === analytics.todayMondayIdx;
          const active = selectedDay === d.index;
          return (
            <Chip
              key={d.index}
              label={isToday ? `${d.short} •` : d.short}
              selected={active}
              onPress={() => setSelectedDay(d.index)}
            />
          );
        })}
      </ScrollView>

      {/* Schedule List */}
      {groupedSections.length === 0 ||
      groupedSections.every((sec) => sec.slots.length === 0) ? (
        <EmptyState
          icon={<CalendarDays size={24} color={colors.cyan} />}
          title="No classes scheduled"
          description="Add recurring classes across multiple weekdays with overlap protection."
          actionLabel="Add Class Period"
          onAction={openCreate}
        />
      ) : (
        <View style={styles.sections}>
          {groupedSections.map((sec) => (
            <View key={sec.dayIdx} style={styles.daySection}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayTitle}>{sec.dayName}</Text>
                {sec.isToday ? <Badge label="TODAY" variant="cyan" /> : null}
              </View>
              {sec.slots.map((slot) => {
                const sub = subjectById.get(slot.subjectId);
                const pal = SUBJECT_PALETTES[sub?.color ?? "violet"];
                const isCoaching = Boolean(slot.instituteBatchId);
                return (
                  <GlassCard key={slot.id} style={styles.slotCard}>
                    <View
                      style={[styles.accentBar, { backgroundColor: pal.hex }]}
                    />
                    <View style={styles.slotBody}>
                      <View style={styles.slotTop}>
                        <Text style={styles.slotTime}>
                          {formatTime12h(slot.startTime)} –{" "}
                          {formatTime12h(slot.endTime)}
                        </Text>
                        {isCoaching ? (
                          <Badge
                            label="Coaching"
                            variant="cyan"
                            icon={<Lock size={10} color={colors.cyan} />}
                          />
                        ) : slot.batchId ? (
                          <Badge label="Batch" variant="violet" />
                        ) : null}
                      </View>
                      <Text style={styles.slotSubject} numberOfLines={1}>
                        {sub?.name ?? "Subject"}
                      </Text>
                      {slot.topic ? (
                        <Text style={styles.slotMeta} numberOfLines={1}>
                          {slot.topic}
                        </Text>
                      ) : null}
                      {slot.room ? (
                        <View style={styles.roomRow}>
                          <MapPin size={12} color={colors.textSubtle} />
                          <Text style={styles.slotMeta}>{slot.room}</Text>
                        </View>
                      ) : null}
                    </View>
                    {!isCoaching ? (
                      <View style={styles.actions}>
                        <Pressable onPress={() => openEdit(slot)} hitSlop={8}>
                          <Pencil size={16} color={colors.textMuted} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setDeleteAllBatch(Boolean(slot.batchId));
                            setDeleteTarget(slot);
                          }}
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
          ))}
        </View>
      )}

      {/* Add / Edit Period Sheet */}
      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? "Edit Class Period" : "Add Class Period"}
        subtitle="Automatically checks for time conflicts"
        footer={
          <Button
            title={editing ? "Save Changes" : "Save to Timetable"}
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Subject</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayStrip}
          >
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

        {editing?.batchId ? (
          <View style={styles.switchRow}>
            <View style={styles.flex1}>
              <Text style={styles.fieldLabel}>Update all batch days</Text>
              <Text style={styles.switchHint}>
                Off updates only this single weekday slot.
              </Text>
            </View>
            <Switch
              value={applyToBatch}
              onValueChange={setApplyToBatch}
              trackColor={{ false: "#1E293B", true: colors.violet }}
              thumbColor="#fff"
            />
          </View>
        ) : null}

        {(!editing?.batchId || applyToBatch) ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Weekdays</Text>
            <View style={styles.daysRow}>
              {DAYS_OF_WEEK.map((d) => {
                const selected = days.includes(d.index);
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
                label="Mon–Sat"
                selected={days.length === 6 && !days.includes(6)}
                onPress={() => setDays([0, 1, 2, 3, 4, 5])}
              />
              <Chip
                label="Every Day"
                selected={days.length === 7}
                onPress={() => setDays([0, 1, 2, 3, 4, 5, 6])}
              />
            </View>
          </View>
        ) : null}

        <View style={styles.timeRow}>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>Start Time</Text>
            <Button
              title={formatTime12h(startTime)}
              variant="secondary"
              icon={<Clock size={15} color={colors.cyan} />}
              onPress={() => setPickingTime("start")}
              fullWidth
            />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>End Time</Text>
            <Button
              title={formatTime12h(endTime)}
              variant="secondary"
              icon={<Clock size={15} color={colors.violetBright} />}
              onPress={() => setPickingTime("end")}
              fullWidth
            />
          </View>
        </View>

        {pickingTime ? (
          <DateTimePicker
            value={timeStringToDate(pickingTime === "start" ? startTime : endTime)}
            mode="time"
            is24Hour={false}
            display={Platform.OS === "android" ? "clock" : "spinner"}
            onChange={(_e, date) => {
              const target = pickingTime;
              setPickingTime(null);
              if (date) {
                const hhmm = `${String(date.getHours()).padStart(2, "0")}:${String(
                  date.getMinutes(),
                ).padStart(2, "0")}`;
                if (target === "start") {
                  setStartTime(hhmm);
                  if (timeToMinutes(endTime) <= timeToMinutes(hhmm)) {
                    setEndTime(
                      minutesToTimeHHMM(
                        timeToMinutes(hhmm) + (profile?.defaultPeriodMinutes ?? 60),
                      ),
                    );
                  }
                } else {
                  setEndTime(hhmm);
                }
              }
            }}
          />
        ) : null}

        <Input
          label="Topic (Optional)"
          placeholder="Electrostatics / Calculus Lecture"
          value={topic}
          onChangeText={setTopic}
        />
        <Input
          label="Room / Location (Optional)"
          placeholder="Room 204 / Online"
          value={room}
          onChangeText={setRoom}
        />
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
      </BottomSheet>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title={deleteAllBatch ? "Delete all batch classes?" : "Delete class?"}
        description={
          deleteAllBatch && deleteTarget?.batchId
            ? `This removes all ${(batchDaysById.get(deleteTarget.batchId) ?? []).length} linked weekday slots for this batch.`
            : "This removes the selected timetable period."
        }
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
  dayStrip: { gap: 8, paddingVertical: 2 },
  sections: { gap: spacing.lg },
  daySection: { gap: 8 },
  dayHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  dayTitle: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  slotCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 13 },
  accentBar: { width: 4, alignSelf: "stretch", borderRadius: 2, minHeight: 42 },
  slotBody: { flex: 1, gap: 3 },
  slotTop: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  slotTime: { fontSize: 12, fontWeight: "700", color: colors.cyan, fontVariant: ["tabular-nums"] },
  slotSubject: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  slotMeta: { fontSize: 12, color: colors.textMuted },
  roomRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  actions: { gap: 14 },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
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
  timeRow: { flexDirection: "row", gap: 10 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  switchHint: { fontSize: 11, color: colors.textMuted },
  formError: { fontSize: 12, color: colors.roseBright, fontWeight: "600" },
});
