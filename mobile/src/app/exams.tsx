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
import {
  Calendar,
  CheckSquare,
  Clock,
  GraduationCap,
  ListChecks,
  Lock,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Square,
  Trash2,
} from "lucide-react-native";
import {
  AppHeader,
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
  createExam,
  deleteExam,
  updateExam,
  updateExamSyllabusChecklist,
} from "@/lib/api";
import {
  formatShortDate,
  formatTime12h,
  generateUuidV4,
  getDateKeyInTimeZone,
  getDaysDifferenceFromKeys,
} from "@/lib/date-utils";
import {
  calculateChecklistReadiness,
  parseBulkChaptersInput,
  parseExamSyllabus,
} from "@/lib/exams-logic";
import type { StudyExam, SyllabusChapter } from "@/types";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

type TimeFilter = "upcoming" | "past" | "all";

export default function ExamsScreen() {
  const { user } = useAuth();
  const {
    exams,
    subjects,
    analytics,
    timeZone,
    refreshing,
    refreshWorkspace,
    stepExamReadinessOptimistic,
  } = useWorkspace();
  const { showToast } = useToast();

  const [timeFilter, setTimeFilter] = useState<TimeFilter>("upcoming");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");

  // Exam CRUD sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<StudyExam | null>(null);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [examDate, setExamDate] = useState(analytics.todayKey);
  const [startTime, setStartTime] = useState("");
  const [room, setRoom] = useState("");
  const [notes, setNotes] = useState("");
  const [readiness, setReadiness] = useState(0);
  const [editingHasChapters, setEditingHasChapters] = useState(false);
  const [showPicker, setShowPicker] = useState<"date" | "time" | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Syllabus checklist sheet
  const [syllabusTarget, setSyllabusTarget] = useState<StudyExam | null>(null);
  const [chapters, setChapters] = useState<SyllabusChapter[]>([]);
  const [syllabusNotes, setSyllabusNotes] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [savingSyllabus, setSavingSyllabus] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<StudyExam | null>(null);
  const [deleting, setDeleting] = useState(false);

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const filteredExams = useMemo(() => {
    return exams
      .filter((e) => {
        if (subjectFilter !== "all" && e.subjectId !== subjectFilter) return false;
        if (timeFilter === "upcoming") return e.examDate >= analytics.todayKey;
        if (timeFilter === "past") return e.examDate < analytics.todayKey;
        return true;
      })
      .sort((a, b) => a.examDate.localeCompare(b.examDate));
  }, [exams, timeFilter, subjectFilter, analytics.todayKey]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setSubjectId(null);
    setExamDate(analytics.todayKey);
    setStartTime("");
    setRoom("");
    setNotes("");
    setReadiness(0);
    setEditingHasChapters(false);
    setFormError(null);
    setSheetOpen(true);
  };

  const openEdit = (exam: StudyExam) => {
    if (exam.broadcastId) {
      showToast("Coaching test details are locked. Tap Chapters to track prep!", "info");
      return;
    }
    const parsed = parseExamSyllabus(exam.syllabusNotes);
    setEditing(exam);
    setTitle(exam.title);
    setSubjectId(exam.subjectId);
    setExamDate(exam.examDate);
    setStartTime(exam.startTime);
    setRoom(exam.room);
    setNotes(parsed.notes);
    setReadiness(exam.readinessPercent);
    setEditingHasChapters(parsed.chapters.length > 0);
    setFormError(null);
    setSheetOpen(true);
  };

  const handleSaveExam = async () => {
    if (!user) return;
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        title,
        subjectId,
        examDate,
        startTime,
        room,
        syllabusNotes: notes,
        readinessPercent: readiness,
      };
      const res = editing
        ? await updateExam(user.id, editing.id, payload)
        : await createExam(user.id, payload);
      if (!res.success) {
        setFormError(res.error ?? "Unable to save exam.");
        return;
      }
      setSheetOpen(false);
      await refreshWorkspace({ silent: true });
      showToast(editing ? "Exam updated!" : "Exam added!", "success");
    } finally {
      setSaving(false);
    }
  };

  const openSyllabus = (exam: StudyExam) => {
    const parsed = parseExamSyllabus(exam.syllabusNotes);
    setSyllabusTarget(exam);
    setChapters(parsed.chapters);
    setSyllabusNotes(parsed.notes);
    setBulkText("");
  };

  const handleAddChapters = () => {
    const added = parseBulkChaptersInput(bulkText);
    if (added.length === 0) return;
    setChapters((prev) => [...prev, ...added]);
    setBulkText("");
  };

  const handleSaveSyllabus = async () => {
    if (!user || !syllabusTarget) return;
    setSavingSyllabus(true);
    try {
      // Include any unsaved lines in the input box automatically
      const pending = parseBulkChaptersInput(bulkText);
      const merged = pending.length > 0 ? [...chapters, ...pending] : chapters;
      const res = await updateExamSyllabusChecklist(user.id, syllabusTarget.id, {
        notes: syllabusNotes,
        chapters: merged,
        fallbackReadiness: merged.length === 0 ? 0 : syllabusTarget.readinessPercent,
      });
      if (!res.success) {
        showToast(res.error ?? "Unable to save checklist.", "error");
        return;
      }
      setSyllabusTarget(null);
      setBulkText("");
      await refreshWorkspace({ silent: true });
      showToast(`Syllabus saved (${res.data?.readinessPercent ?? 0}% ready)!`, "success");
    } finally {
      setSavingSyllabus(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteExam(user.id, deleteTarget.id);
      if (!res.success) {
        showToast(res.error ?? "Could not delete exam.", "error");
        return;
      }
      setDeleteTarget(null);
      await refreshWorkspace({ silent: true });
      showToast("Exam deleted.", "info");
    } finally {
      setDeleting(false);
    }
  };

  const liveSyllabusReadiness = syllabusTarget
    ? calculateChecklistReadiness(
        chapters,
        chapters.length === 0 ? 0 : syllabusTarget.readinessPercent,
      )
    : 0;

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      contentContainerStyle={styles.content}
    >
      <AppHeader
        title="Exams & Syllabus"
        subtitle={`${analytics.upcomingExamsCount} upcoming · ${analytics.averageExamReadiness}% avg ready`}
        rightSlot={
          <Button
            title="Add"
            size="sm"
            icon={<Plus size={16} color="#fff" />}
            onPress={openCreate}
          />
        }
      />

      <View style={styles.filterRow}>
        {(
          [
            ["upcoming", "Upcoming"],
            ["past", "Past"],
            ["all", "All"],
          ] as Array<[TimeFilter, string]>
        ).map(([k, label]) => (
          <Chip
            key={k}
            label={label}
            selected={timeFilter === k}
            onPress={() => setTimeFilter(k)}
          />
        ))}
      </View>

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

      {filteredExams.length === 0 ? (
        <EmptyState
          icon={<GraduationCap size={24} color={colors.amberBright} />}
          title="No exams in this view"
          description="Track exam countdowns, syllabus chapters, and live readiness percentages."
          actionLabel="Schedule Exam"
          onAction={openCreate}
        />
      ) : (
        <View style={styles.list}>
          {filteredExams.map((exam) => {
            const sub = exam.subjectId ? subjectById.get(exam.subjectId) : null;
            const pal = SUBJECT_PALETTES[sub?.color ?? "amber"];
            const parsed = parseExamSyllabus(exam.syllabusNotes);
            const hasChapters = parsed.chapters.length > 0;
            const doneChapters = parsed.chapters.filter((c) => c.done).length;
            const daysLeft = getDaysDifferenceFromKeys(
              exam.examDate,
              analytics.todayKey,
            );
            const isPast = daysLeft < 0;

            return (
              <GlassCard key={exam.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.flex1}>
                    <View style={styles.badgeRow}>
                      {sub ? <Badge label={sub.name} dotColor={pal.hex} /> : null}
                      {exam.broadcastId ? (
                        <Badge
                          label={exam.instituteName || "Coaching Test"}
                          variant="cyan"
                          icon={<Lock size={10} color={colors.cyan} />}
                        />
                      ) : null}
                    </View>
                    <Text style={styles.examTitle}>{exam.title}</Text>
                    <View style={styles.metaLine}>
                      <Calendar size={12} color={colors.textMuted} />
                      <Text style={styles.metaText}>
                        {formatShortDate(exam.examDate)}
                        {exam.startTime ? ` · ${formatTime12h(exam.startTime)}` : ""}
                      </Text>
                      {exam.room ? (
                        <>
                          <MapPin size={12} color={colors.textMuted} />
                          <Text style={styles.metaText}>{exam.room}</Text>
                        </>
                      ) : null}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.countdownBox,
                      isPast && {
                        backgroundColor: "rgba(255,255,255,0.05)",
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.countdownNum,
                        isPast && { color: colors.textMuted },
                      ]}
                    >
                      {isPast ? "Done" : daysLeft === 0 ? "Today" : `${daysLeft}d`}
                    </Text>
                    {!isPast && daysLeft > 0 ? (
                      <Text style={styles.countdownSub}>left</Text>
                    ) : null}
                  </View>
                </View>

                {/* Readiness Bar & Controls */}
                <View style={styles.readinessBlock}>
                  <View style={styles.readinessTop}>
                    <Text style={styles.readinessLabel}>
                      {hasChapters
                        ? `Chapters: ${doneChapters}/${parsed.chapters.length}`
                        : "Prep Readiness"}
                    </Text>
                    <Text style={styles.readinessVal}>
                      {exam.readinessPercent}%
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width: `${exam.readinessPercent}%`,
                          backgroundColor:
                            exam.readinessPercent >= 75
                              ? colors.emerald
                              : exam.readinessPercent >= 45
                                ? colors.amber
                                : colors.rose,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.controlsRow}>
                    <Button
                      title={hasChapters ? `Chapters (${doneChapters}/${parsed.chapters.length})` : "Add Chapters"}
                      variant="outline"
                      size="sm"
                      icon={<ListChecks size={14} color={colors.violetBright} />}
                      onPress={() => openSyllabus(exam)}
                      style={styles.flex1}
                    />
                    {!hasChapters ? (
                      <View style={styles.stepper}>
                        <Pressable
                          onPress={() =>
                            stepExamReadinessOptimistic(exam, exam.readinessPercent - 10)
                          }
                          style={styles.stepBtn}
                          accessibilityLabel="Decrease readiness by 10%"
                        >
                          <Minus size={14} color={colors.textPrimary} />
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            stepExamReadinessOptimistic(exam, exam.readinessPercent + 10)
                          }
                          style={styles.stepBtn}
                          accessibilityLabel="Increase readiness by 10%"
                        >
                          <Plus size={14} color={colors.textPrimary} />
                        </Pressable>
                      </View>
                    ) : null}
                    {!exam.broadcastId ? (
                      <View style={styles.iconActions}>
                        <Pressable onPress={() => openEdit(exam)} hitSlop={8}>
                          <Pencil size={16} color={colors.textMuted} />
                        </Pressable>
                        <Pressable onPress={() => setDeleteTarget(exam)} hitSlop={8}>
                          <Trash2 size={16} color={colors.roseBright} />
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                </View>
              </GlassCard>
            );
          })}
        </View>
      )}

      {/* Exam Create / Edit Sheet */}
      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? "Edit Exam" : "Schedule Exam"}
        subtitle="Track date, venue, and prep progress"
        footer={
          <Button
            title={editing ? "Save Changes" : "Add Exam"}
            onPress={handleSaveExam}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <Input
          label="Exam Title"
          placeholder="Mid-Term Physics Exam"
          value={title}
          onChangeText={setTitle}
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Subject</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
            <Chip label="General" selected={subjectId === null} onPress={() => setSubjectId(null)} />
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

        <View style={styles.row2}>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>Exam Date</Text>
            <Button
              title={formatShortDate(examDate)}
              variant="secondary"
              icon={<Calendar size={15} color={colors.amberBright} />}
              onPress={() => setShowPicker("date")}
              fullWidth
            />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>Start Time</Text>
            <Button
              title={startTime ? formatTime12h(startTime) : "Optional"}
              variant="secondary"
              icon={<Clock size={15} color={colors.cyan} />}
              onPress={() => setShowPicker("time")}
              fullWidth
            />
          </View>
        </View>

        {showPicker === "date" ? (
          <DateTimePicker
            value={new Date(`${examDate}T12:00:00Z`)}
            mode="date"
            display={Platform.OS === "android" ? "calendar" : "spinner"}
            onChange={(_e, d) => {
              setShowPicker(null);
              if (d) setExamDate(getDateKeyInTimeZone(d, timeZone));
            }}
          />
        ) : null}
        {showPicker === "time" ? (
          <DateTimePicker
            value={new Date()}
            mode="time"
            display={Platform.OS === "android" ? "clock" : "spinner"}
            onChange={(_e, d) => {
              setShowPicker(null);
              if (d) {
                setStartTime(
                  `${String(d.getHours()).padStart(2, "0")}:${String(
                    d.getMinutes(),
                  ).padStart(2, "0")}`,
                );
              }
            }}
          />
        ) : null}

        <Input label="Room / Hall (Optional)" placeholder="Hall B" value={room} onChangeText={setRoom} />
        <Input
          label="Syllabus Notes (Optional)"
          placeholder="Key formulas, marking scheme..."
          value={notes}
          onChangeText={setNotes}
          multiline
        />
        {!editingHasChapters ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Initial Readiness: {readiness}%</Text>
            <View style={styles.filterRow}>
              {[0, 25, 50, 75, 100].map((v) => (
                <Chip key={v} label={`${v}%`} selected={readiness === v} onPress={() => setReadiness(v)} />
              ))}
            </View>
          </View>
        ) : (
          <Text style={styles.hintText}>
            Existing chapter checklist is preserved automatically when saving.
          </Text>
        )}
        {formError ? <Text style={styles.error}>{formError}</Text> : null}
      </BottomSheet>

      {/* Syllabus Checklist Sheet */}
      <BottomSheet
        visible={Boolean(syllabusTarget)}
        onClose={() => setSyllabusTarget(null)}
        title={syllabusTarget?.title ?? "Syllabus Checklist"}
        subtitle={`Auto-synced readiness: ${liveSyllabusReadiness}%`}
        footer={
          <Button
            title="Save Checklist"
            onPress={handleSaveSyllabus}
            loading={savingSyllabus}
            fullWidth
            size="lg"
          />
        }
      >
        <Input
          label="Add Chapters (one per line — commas preserved!)"
          placeholder={"Laws of Motion, Friction\nWork, Energy & Power\nRotational Dynamics"}
          value={bulkText}
          onChangeText={setBulkText}
          multiline
        />
        <Button
          title="Add to Checklist"
          variant="secondary"
          size="sm"
          icon={<Plus size={15} color={colors.cyan} />}
          onPress={handleAddChapters}
        />

        {chapters.length > 0 ? (
          <View style={styles.chapterList}>
            {chapters.map((ch) => (
              <Pressable
                key={ch.id || generateUuidV4()}
                onPress={() =>
                  setChapters((prev) =>
                    prev.map((c) => (c.id === ch.id ? { ...c, done: !c.done } : c)),
                  )
                }
                accessibilityRole="checkbox"
                accessibilityState={{ checked: ch.done }}
                style={styles.chapterRow}
              >
                {ch.done ? (
                  <CheckSquare size={20} color={colors.emeraldBright} />
                ) : (
                  <Square size={20} color={colors.textSubtle} />
                )}
                <Text
                  style={[styles.chapterTitle, ch.done && styles.chapterDone]}
                >
                  {ch.title}
                </Text>
                <Pressable
                  onPress={() =>
                    setChapters((prev) => prev.filter((c) => c.id !== ch.id))
                  }
                  hitSlop={8}
                >
                  <Trash2 size={15} color={colors.roseBright} />
                </Pressable>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={styles.hintText}>
            No chapters yet. Add one per line above to auto-calculate readiness.
          </Text>
        )}

        <Input
          label="Extra Notes"
          placeholder="Important topics or teacher tips..."
          value={syllabusNotes}
          onChangeText={setSyllabusNotes}
          multiline
        />
      </BottomSheet>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete exam?"
        description={`Remove "${deleteTarget?.title ?? ""}" and its syllabus checklist?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  list: { gap: 10 },
  card: { gap: 12 },
  cardHeader: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  flex1: { flex: 1 },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 4 },
  examTitle: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  metaLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 5, marginTop: 4 },
  metaText: { fontSize: 12, color: colors.textMuted, marginRight: 6 },
  countdownBox: {
    minWidth: 58,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    alignItems: "center",
  },
  countdownNum: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.amberBright,
    fontVariant: ["tabular-nums"],
  },
  countdownSub: { fontSize: 10, fontWeight: "600", color: colors.amberBright },
  readinessBlock: { gap: 8 },
  readinessTop: { flexDirection: "row", justifyContent: "space-between" },
  readinessLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
  readinessVal: { fontSize: 12, fontWeight: "800", color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  track: { height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 4 },
  controlsRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  stepper: { flexDirection: "row", gap: 6 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActions: { flexDirection: "row", gap: 12, paddingLeft: 4 },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  row2: { flexDirection: "row", gap: 10 },
  hintText: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  error: { fontSize: 12, color: colors.roseBright, fontWeight: "600" },
  chapterList: { gap: 8 },
  chapterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chapterTitle: { flex: 1, fontSize: 13, color: colors.textPrimary, fontWeight: "500" },
  chapterDone: { textDecorationLine: "line-through", color: colors.textSubtle },
});
