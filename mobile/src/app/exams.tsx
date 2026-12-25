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
  AnimatedRing,
  AppHeader,
  Badge,
  BottomSheet,
  Chip,
  ConfirmDialog,
  EmptyState,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  ProgressBar,
  Screen,
  SecondaryButton,
  SegmentedRail,
  SyncBadge,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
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
import { enterSection, haptic } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

type TimeFilter = "upcoming" | "past" | "all";

export default function ExamsScreen() {
  const { user } = useAuth();
  const { isReducedMotion } = useMotion();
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

  const nearestExam = analytics.upcomingExams[0] ?? null;
  const nearestDays = nearestExam
    ? Math.max(0, getDaysDifferenceFromKeys(nearestExam.examDate, analytics.todayKey))
    : 0;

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
      showToast(editing ? "Exam updated" : "Exam added", "success");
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
    haptic.tick();
    setChapters((prev) => [...prev, ...added]);
    setBulkText("");
  };

  const handleSaveSyllabus = async () => {
    if (!user || !syllabusTarget) return;
    setSavingSyllabus(true);
    try {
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
      showToast(`Syllabus saved (${res.data?.readinessPercent ?? 0}% ready)`, "success");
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
      showToast("Exam deleted", "info");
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
      provideBlurTarget
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="ASSESSMENTS"
          title="Exams & Syllabus"
          subtitle={`${analytics.upcomingExamsCount} upcoming · ${analytics.averageExamReadiness}% avg ready`}
          rightSlot={
            <PrimaryButton
              title="Add"
              pill
              size="sm"
              icon={<Plus size={15} color="#FFFFFF" strokeWidth={2.4} />}
              onPress={openCreate}
            />
          }
        />
      }
    >
      {/* Dramatic Countdown Hero */}
      {nearestExam && timeFilter === "upcoming" ? (
        <Animated.View entering={enterSection(0, isReducedMotion)}>
          <GlassSurface
            material="aurora"
            borderRadius={radius.xxl}
            blurIntensity={18}
            contentStyle={styles.heroInner}
          >
            <View style={styles.heroLeft}>
              <View style={styles.heroTags}>
                <Text style={styles.heroOverline}>NEXT EXAM</Text>
                {nearestExam.broadcastId ? (
                  <SyncBadge compact label={nearestExam.instituteName || "Test"} />
                ) : null}
              </View>
              <Text numberOfLines={2} style={styles.heroTitle}>
                {nearestExam.title}
              </Text>
              <Text style={styles.heroDays}>
                {nearestDays === 0 ? "Today" : `${nearestDays}d left`}
              </Text>
              <Text style={styles.heroDate}>
                {formatShortDate(nearestExam.examDate)}
                {nearestExam.startTime ? ` · ${formatTime12h(nearestExam.startTime)}` : ""}
              </Text>
            </View>
            <AnimatedRing
              progress={nearestExam.readinessPercent / 100}
              size={92}
              strokeWidth={8}
              startColor={nearestDays <= 3 ? colors.rose : colors.amber}
              endColor={nearestExam.readinessPercent >= 75 ? colors.emeraldBright : colors.cyan}
            >
              <Text style={styles.ringVal}>{nearestExam.readinessPercent}%</Text>
              <Text style={styles.ringLbl}>ready</Text>
            </AnimatedRing>
          </GlassSurface>
        </Animated.View>
      ) : null}

      <Animated.View entering={enterSection(1, isReducedMotion)} style={styles.filters}>
        <SegmentedRail<TimeFilter>
          value={timeFilter}
          onChange={setTimeFilter}
          options={[
            { value: "upcoming", label: "Upcoming" },
            { value: "past", label: "Past" },
            { value: "all", label: "All" },
          ]}
        />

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
      </Animated.View>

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
            const readinessColor =
              exam.readinessPercent >= 75
                ? colors.emeraldBright
                : exam.readinessPercent >= 45
                  ? colors.amberBright
                  : colors.roseBright;

            return (
              <Animated.View key={exam.id} layout={LinearTransition.duration(220)}>
                <GlassSurface
                  material="obsidian"
                  borderRadius={radius.xl}
                  blurIntensity={0}
                  contentStyle={styles.cardInner}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.flex1}>
                      <View style={styles.badgeRow}>
                        {sub ? <Badge label={sub.name} dotColor={pal.hex} /> : null}
                        {exam.broadcastId ? (
                          <SyncBadge
                            compact
                            label={exam.instituteName || "Coaching Test"}
                          />
                        ) : null}
                      </View>
                      <Text style={styles.examTitle}>{exam.title}</Text>
                      <View style={styles.metaLine}>
                        <Calendar size={11.5} color={colors.textSubtle} />
                        <Text style={styles.metaText}>
                          {formatShortDate(exam.examDate)}
                          {exam.startTime ? ` · ${formatTime12h(exam.startTime)}` : ""}
                        </Text>
                        {exam.room ? (
                          <>
                            <MapPin size={11.5} color={colors.textSubtle} />
                            <Text style={styles.metaText}>{exam.room}</Text>
                          </>
                        ) : null}
                      </View>
                    </View>

                    <View
                      style={[
                        styles.countdownBox,
                        isPast && styles.countdownDone,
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
                    </View>
                  </View>

                  <View style={styles.readinessBlock}>
                    <View style={styles.readinessTop}>
                      <Text style={styles.readinessLabel}>
                        {hasChapters
                          ? `Syllabus · ${doneChapters}/${parsed.chapters.length}`
                          : "Prep Readiness"}
                      </Text>
                      <Text style={[styles.readinessVal, { color: readinessColor }]}>
                        {exam.readinessPercent}%
                      </Text>
                    </View>
                    <ProgressBar
                      progress={exam.readinessPercent / 100}
                      height={4.5}
                      color={readinessColor}
                    />
                  </View>

                  <View style={styles.controlsRow}>
                    <SecondaryButton
                      title={
                        hasChapters
                          ? `Chapters (${doneChapters}/${parsed.chapters.length})`
                          : "Add Chapters"
                      }
                      pill
                      size="sm"
                      icon={<ListChecks size={14} color={colors.cyan} />}
                      onPress={() => openSyllabus(exam)}
                      style={styles.flex1}
                    />
                    {!hasChapters ? (
                      <View style={styles.stepper}>
                        <Pressable
                          onPress={() => {
                            haptic.tick();
                            stepExamReadinessOptimistic(exam, exam.readinessPercent - 10);
                          }}
                          style={styles.stepBtn}
                          accessibilityLabel="Decrease readiness by 10%"
                        >
                          <Minus size={14} color={colors.textPrimary} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            haptic.tick();
                            stepExamReadinessOptimistic(exam, exam.readinessPercent + 10);
                          }}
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
                          <Pencil size={15} color={colors.textMuted} />
                        </Pressable>
                        <Pressable onPress={() => setDeleteTarget(exam)} hitSlop={8}>
                          <Trash2 size={15} color={colors.roseBright} />
                        </Pressable>
                      </View>
                    ) : (
                      <Lock size={13} color={colors.cyan} />
                    )}
                  </View>
                </GlassSurface>
              </Animated.View>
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
          <PrimaryButton
            title={editing ? "Save Changes" : "Add Exam"}
            pill
            onPress={handleSaveExam}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <GlassInput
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
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>Date</Text>
            <SecondaryButton
              title={formatShortDate(examDate)}
              pill
              icon={<Calendar size={14} color={colors.amberBright} />}
              onPress={() => setShowPicker("date")}
              fullWidth
            />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>Time</Text>
            <SecondaryButton
              title={startTime ? formatTime12h(startTime) : "Optional"}
              pill
              icon={<Clock size={14} color={colors.cyan} />}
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

        <GlassInput label="Room / Hall (Optional)" placeholder="Hall B" value={room} onChangeText={setRoom} />
        <GlassInput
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
          <PrimaryButton
            title="Save Checklist"
            pill
            onPress={handleSaveSyllabus}
            loading={savingSyllabus}
            fullWidth
            size="lg"
          />
        }
      >
        <GlassInput
          label="Add Chapters (one per line — commas preserved)"
          placeholder={"Laws of Motion, Friction\nWork, Energy & Power\nRotational Dynamics"}
          value={bulkText}
          onChangeText={setBulkText}
          multiline
        />
        <SecondaryButton
          title="Add to Checklist"
          pill
          size="sm"
          icon={<Plus size={14} color={colors.cyan} />}
          onPress={handleAddChapters}
        />

        {chapters.length > 0 ? (
          <View style={styles.chapterList}>
            {chapters.map((ch) => (
              <Pressable
                key={ch.id || generateUuidV4()}
                onPress={() => {
                  haptic.tick();
                  setChapters((prev) =>
                    prev.map((c) => (c.id === ch.id ? { ...c, done: !c.done } : c)),
                  );
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: ch.done }}
                style={styles.chapterRow}
              >
                {ch.done ? (
                  <CheckSquare size={19} color={colors.emeraldBright} />
                ) : (
                  <Square size={19} color={colors.textSubtle} />
                )}
                <Text style={[styles.chapterTitle, ch.done && styles.chapterDone]}>
                  {ch.title}
                </Text>
                <Pressable
                  onPress={() =>
                    setChapters((prev) => prev.filter((c) => c.id !== ch.id))
                  }
                  hitSlop={8}
                >
                  <Trash2 size={14} color={colors.roseBright} />
                </Pressable>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={styles.hintText}>
            No chapters yet. Add one per line above to auto-calculate readiness.
          </Text>
        )}

        <GlassInput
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
  content: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  heroInner: {
    padding: spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroLeft: { flex: 1, gap: 4 },
  heroTags: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroOverline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.amberBright,
    letterSpacing: 1.25,
  },
  heroTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 16.5,
    color: colors.textPrimary,
    letterSpacing: -0.25,
  },
  heroDays: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 28,
    color: colors.textPrimary,
    letterSpacing: -0.8,
    fontVariant: ["tabular-nums"],
  },
  heroDate: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  ringVal: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  ringLbl: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 10,
    color: colors.textMuted,
  },
  filters: { gap: 10 },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  list: { gap: 12 },
  cardInner: { padding: 16, gap: 13 },
  cardHeader: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  flex1: { flex: 1 },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 4 },
  examTitle: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 16,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  metaLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 4,
  },
  metaText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    marginRight: 6,
    fontVariant: ["tabular-nums"],
  },
  countdownBox: {
    minWidth: 54,
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: radius.md,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.28)",
    alignItems: "center",
  },
  countdownDone: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderColor: colors.border,
  },
  countdownNum: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    color: colors.amberBright,
    fontVariant: ["tabular-nums"],
  },
  readinessBlock: { gap: 7 },
  readinessTop: { flexDirection: "row", justifyContent: "space-between" },
  readinessLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  readinessVal: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  controlsRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepper: { flexDirection: "row", gap: 6 },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActions: { flexDirection: "row", gap: 12, paddingLeft: 4 },
  fieldGroup: { gap: 8 },
  fieldLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  row2: { flexDirection: "row", gap: 10 },
  hintText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 18,
  },
  error: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.roseBright,
  },
  chapterList: { gap: 8 },
  chapterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chapterTitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  chapterDone: { textDecorationLine: "line-through", color: colors.textSubtle },
});
