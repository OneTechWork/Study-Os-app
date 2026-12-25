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
import { router } from "expo-router";
import Animated from "react-native-reanimated";
import {
  AlertTriangle,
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
  Chip,
  ConfirmDialog,
  EmptyState,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SyncBadge,
  Toggle,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  createTimetablePeriods,
  deleteTimetablePeriods,
  updateTimetablePeriods,
} from "@/lib/api";
import { DAYS_OF_WEEK } from "@/lib/constants";
import {
  formatTime12h,
  getZonedDateParts,
  minutesToTimeHHMM,
  timeToMinutes,
} from "@/lib/date-utils";
import type { TimetablePeriod } from "@/types";
import { enterSection, haptic } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

function timeStringToDate(hhmm: string): Date {
  const [h, m] = (hhmm || "09:00").split(":").map(Number);
  const d = new Date();
  d.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

export default function TimetableScreen() {
  const { user, profile } = useAuth();
  const { isReducedMotion } = useMotion();
  const {
    timetable,
    subjects,
    analytics,
    timeZone,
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

  const nowParts = getZonedDateParts(new Date(), timeZone);
  const nowMinutes = nowParts.hour * 60 + nowParts.minute;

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

  // Live instant clash preview inside the Add/Edit sheet
  const clashWarning = useMemo(() => {
    const startM = timeToMinutes(startTime);
    const endM = timeToMinutes(endTime);
    if (!sheetOpen || endM <= startM || days.length === 0) return null;
    const ignoredIds = new Set<string>();
    if (editing) {
      ignoredIds.add(editing.id);
      if (applyToBatch && editing.batchId) {
        for (const p of batchDaysById.get(editing.batchId) ?? []) {
          ignoredIds.add(p.id);
        }
      }
    }
    const targetDays = applyToBatch || !editing?.batchId ? days : [days[0]];
    for (const p of timetable) {
      if (ignoredIds.has(p.id)) continue;
      if (!targetDays.includes(p.dayOfWeek)) continue;
      const ps = p.startTime ? timeToMinutes(p.startTime) : -1;
      const pe = p.endTime ? timeToMinutes(p.endTime) : -1;
      if (ps < 0 || pe < 0) continue;
      if (startM < pe && endM > ps) {
        const sub = subjectById.get(p.subjectId);
        return `Overlaps ${sub?.name ?? "class"} on ${DAYS_OF_WEEK[p.dayOfWeek].short} (${formatTime12h(p.startTime)}–${formatTime12h(p.endTime)})`;
      }
    }
    return null;
  }, [sheetOpen, startTime, endTime, days, editing, applyToBatch, batchDaysById, timetable, subjectById]);

  const groupedSections = useMemo(() => {
    const targetDays =
      selectedDay === "all"
        ? DAYS_OF_WEEK.map((d) => d.index)
        : [selectedDay];
    return targetDays
      .map((dayIdx) => {
        const slots = timetable
          .filter((p) => p.dayOfWeek === dayIdx)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        return {
          dayIdx,
          dayName: DAYS_OF_WEEK[dayIdx].full,
          isToday: dayIdx === analytics.todayMondayIdx,
          slots,
        };
      })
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
    haptic.tick();
    setDays((prev) =>
      prev.includes(idx)
        ? prev.filter((d) => d !== idx)
        : [...prev, idx].sort((a, b) => a - b),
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
      showToast(editing ? "Class updated" : "Class added to schedule", "success");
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
      showToast(ids.length > 1 ? `Removed ${ids.length} batch classes` : "Class removed", "info");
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
          <Text style={styles.overline}>TIMELINE</Text>
          <Text style={styles.title}>Schedule</Text>
          <Text style={styles.subtitle}>
            {timetable.length} weekly period{timetable.length === 1 ? "" : "s"}
          </Text>
        </View>
        <PrimaryButton
          title="Add"
          pill
          size="sm"
          icon={<Plus size={15} color="#FFFFFF" strokeWidth={2.4} />}
          onPress={openCreate}
        />
      </Animated.View>

      {/* Weekday Selector Strip */}
      <Animated.View entering={enterSection(1, isReducedMotion)}>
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
            return (
              <Chip
                key={d.index}
                label={d.short}
                dotColor={isToday ? colors.cyan : undefined}
                selected={selectedDay === d.index}
                onPress={() => setSelectedDay(d.index)}
              />
            );
          })}
        </ScrollView>
      </Animated.View>

      {/* Vertical Timeline */}
      {groupedSections.length === 0 ||
      groupedSections.every((sec) => sec.slots.length === 0) ? (
        <EmptyState
          icon={<CalendarDays size={24} color={colors.cyan} />}
          title="No classes scheduled"
          description="Add recurring lectures across weekdays with instant conflict detection."
          actionLabel="Add Class Period"
          onAction={openCreate}
        />
      ) : (
        <View style={styles.sections}>
          {groupedSections.map((sec) => {
            let nextShown = false;
            return (
              <View key={sec.dayIdx} style={styles.daySection}>
                <View style={styles.dayHeader}>
                  <Text style={styles.dayTitle}>{sec.dayName}</Text>
                  {sec.isToday ? <Badge label="TODAY" variant="cyan" /> : null}
                </View>

                <View style={styles.timelineWrap}>
                  {sec.slots.map((slot, idx) => {
                    const sub = subjectById.get(slot.subjectId);
                    const pal = SUBJECT_PALETTES[sub?.color ?? "violet"];
                    const isCoaching = Boolean(slot.instituteBatchId);
                    const sm = slot.startTime ? timeToMinutes(slot.startTime) : -1;
                    const em = slot.endTime ? timeToMinutes(slot.endTime) : -1;
                    const isLive = sec.isToday && sm >= 0 && nowMinutes >= sm && nowMinutes < em;
                    const isNext = sec.isToday && !isLive && !nextShown && sm > nowMinutes;
                    if (isNext) nextShown = true;

                    return (
                      <View key={slot.id} style={styles.timelineRow}>
                        {/* Left time & rail */}
                        <View style={styles.timeCol}>
                          <Text style={[styles.startTimeTxt, isLive && { color: colors.cyan }]}>
                            {formatTime12h(slot.startTime).replace(" ", "\n")}
                          </Text>
                        </View>

                        <View style={styles.railCol}>
                          <View
                            style={[
                              styles.railDot,
                              { backgroundColor: isLive ? colors.cyan : pal.hex },
                              isLive && styles.railDotLive,
                            ]}
                          />
                          {idx < sec.slots.length - 1 ? <View style={styles.railLine} /> : null}
                        </View>

                        <GlassSurface
                          material={isLive || isNext ? "crystal" : "obsidian"}
                          borderRadius={radius.lg}
                          blurIntensity={0}
                          style={styles.slotOuter}
                          contentStyle={styles.slotInner}
                        >
                          <View style={styles.slotBody}>
                            <View style={styles.slotTop}>
                              <Text style={styles.slotRange}>
                                {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                              </Text>
                              {isLive ? (
                                <Badge label="LIVE" variant="cyan" dotColor={colors.cyan} />
                              ) : isNext ? (
                                <Badge label="NEXT" variant="violet" />
                              ) : null}
                              {isCoaching ? (
                                <SyncBadge compact label="Synced" />
                              ) : slot.batchId ? (
                                <Badge label="Batch" variant="neutral" />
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
                                <MapPin size={11} color={colors.textSubtle} />
                                <Text style={styles.slotMeta}>{slot.room}</Text>
                              </View>
                            ) : null}
                          </View>

                          {!isCoaching ? (
                            <View style={styles.actions}>
                              <Pressable
                                onPress={() => openEdit(slot)}
                                hitSlop={8}
                                accessibilityLabel="Edit class"
                              >
                                <Pencil size={15} color={colors.textMuted} />
                              </Pressable>
                              <Pressable
                                onPress={() => {
                                  setDeleteAllBatch(Boolean(slot.batchId));
                                  setDeleteTarget(slot);
                                }}
                                hitSlop={8}
                                accessibilityLabel="Delete class"
                              >
                                <Trash2 size={15} color={colors.roseBright} />
                              </Pressable>
                            </View>
                          ) : (
                            <Lock size={13} color={colors.cyan} />
                          )}
                        </GlassSurface>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Add / Edit Period Sheet */}
      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? "Edit Class Period" : "Add Class Period"}
        subtitle="Real-time overlap & clash detection"
        footer={
          <PrimaryButton
            title={editing ? "Save Changes" : "Save to Schedule"}
            pill
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        {clashWarning ? (
          <View style={styles.clashBanner}>
            <AlertTriangle size={15} color={colors.amberBright} />
            <Text style={styles.clashText}>{clashWarning}</Text>
          </View>
        ) : null}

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
            <Toggle
              value={applyToBatch}
              onValueChange={setApplyToBatch}
              accessibilityLabel="Update all batch days"
            />
          </View>
        ) : null}

        {!editing?.batchId || applyToBatch ? (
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
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>Start</Text>
            <SecondaryButton
              title={formatTime12h(startTime)}
              pill
              icon={<Clock size={14} color={colors.cyan} />}
              onPress={() => setPickingTime("start")}
              fullWidth
            />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>End</Text>
            <SecondaryButton
              title={formatTime12h(endTime)}
              pill
              icon={<Clock size={14} color={colors.violetBright} />}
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

        <GlassInput
          label="Topic (Optional)"
          placeholder="Electrostatics / Calculus Lecture"
          value={topic}
          onChangeText={setTopic}
        />
        <GlassInput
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
  dayStrip: { gap: 8, paddingVertical: 2 },
  sections: { gap: spacing.xl },
  daySection: { gap: 12 },
  dayHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  dayTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 16,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  timelineWrap: { gap: 0 },
  timelineRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginBottom: 12,
  },
  timeCol: {
    width: 48,
    paddingTop: 12,
    alignItems: "flex-end",
  },
  startTimeTxt: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.textMuted,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  railCol: {
    width: 14,
    alignItems: "center",
    paddingTop: 16,
  },
  railDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  railDotLive: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: "rgba(103, 232, 249, 0.35)",
  },
  railLine: {
    flex: 1,
    width: 1,
    backgroundColor: colors.divider,
    marginTop: 6,
    marginBottom: -22,
  },
  slotOuter: {
    flex: 1,
  },
  slotInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
  },
  slotBody: { flex: 1, gap: 3 },
  slotTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  slotRange: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11.5,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  slotSubject: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  slotMeta: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  roomRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
  actions: { gap: 12, alignItems: "center" },
  clashBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.30)",
    borderRadius: radius.sm,
    padding: 11,
  },
  clashText: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.amberBright,
  },
  fieldGroup: { gap: 8 },
  fieldLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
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
  timeRow: { flexDirection: "row", gap: 10 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: "rgba(255,255,255,0.035)",
  },
  switchHint: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textMuted,
  },
  formError: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.roseBright,
  },
});
