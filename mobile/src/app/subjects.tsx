import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import {
  BookOpen,
  Check,
  Pencil,
  Plus,
  Trash2,
  User as UserIcon,
} from "lucide-react-native";
import {
  AnimatedCounter,
  AppHeader,
  Badge,
  BottomSheet,
  ConfirmDialog,
  EmptyState,
  GlassDivider,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  ProgressBar,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { createSubject, deleteSubject, updateSubject } from "@/lib/api";
import type { StudySubject } from "@/types";
import { enterSection, haptic } from "@/theme/motion";
import {
  colors,
  radius,
  spacing,
  SUBJECT_COLORS,
  SUBJECT_PALETTES,
  type SubjectColor,
} from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

export default function SubjectsScreen() {
  const { user } = useAuth();
  const { isReducedMotion } = useMotion();
  const { subjects, refreshing, refreshWorkspace } = useWorkspace();
  const { showToast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<StudySubject | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [teacher, setTeacher] = useState("");
  const [color, setColor] = useState<SubjectColor>("violet");
  const [targetHours, setTargetHours] = useState("6");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<StudySubject | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setCode("");
    setTeacher("");
    setColor(SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length]);
    setTargetHours("6");
    setFormError(null);
    setSheetOpen(true);
  };

  const openEdit = (sub: StudySubject) => {
    setEditing(sub);
    setName(sub.name);
    setCode(sub.code);
    setTeacher(sub.teacher);
    setColor(sub.color);
    setTargetHours(String(sub.targetHoursPerWeek));
    setFormError(null);
    setSheetOpen(true);
  };

  const handleSave = async () => {
    if (!user) return;
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        name,
        code,
        teacher,
        color,
        targetHoursPerWeek: Number(targetHours),
      };
      const res = editing
        ? await updateSubject(user.id, editing.id, payload)
        : await createSubject(user.id, payload);
      if (!res.success) {
        setFormError(res.error ?? "Unable to save subject.");
        return;
      }
      setSheetOpen(false);
      await refreshWorkspace({ silent: true });
      showToast(editing ? "Subject updated" : "Subject added", "success");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteSubject(user.id, deleteTarget.id);
      if (!res.success) {
        showToast(res.error ?? "Could not delete subject.", "error");
        return;
      }
      setDeleteTarget(null);
      await refreshWorkspace({ silent: true });
      showToast("Subject removed", "info");
    } finally {
      setDeleting(false);
    }
  };

  const totalWeeklyTarget = subjects.reduce(
    (sum, s) => sum + s.targetHoursPerWeek,
    0,
  );
  const totalLogged = subjects.reduce(
    (sum, s) => sum + s.completedHoursThisWeek,
    0,
  );
  const overallRatio =
    totalWeeklyTarget > 0 ? Math.min(1, totalLogged / totalWeeklyTarget) : 0;

  return (
    <Screen
      scroll
      provideBlurTarget
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="CURRICULUM"
          title="Subjects"
          subtitle={`${subjects.length} active · weekly hour targets`}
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
      {subjects.length > 0 ? (
        <Animated.View entering={enterSection(0, isReducedMotion)}>
          <GlassSurface
            material="aurora"
            borderRadius={radius.xl}
            blurIntensity={0}
            contentStyle={styles.summaryInner}
          >
            <View style={styles.summaryTop}>
              <View>
                <Text style={styles.summaryOverline}>WEEKLY MASTERY</Text>
                <View style={styles.summaryNums}>
                  <AnimatedCounter
                    value={totalLogged}
                    formatter={(v) => `${v.toFixed(1)}h`}
                    style={styles.summaryBig}
                  />
                  <Text style={styles.summaryTarget}>
                    / {totalWeeklyTarget.toFixed(1)}h target
                  </Text>
                </View>
              </View>
              <Text style={styles.summaryPct}>
                {Math.round(overallRatio * 100)}%
              </Text>
            </View>
            <ProgressBar progress={overallRatio} height={5} />
          </GlassSurface>
        </Animated.View>
      ) : null}

      {subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={24} color={colors.violetBright} />}
          title="No subjects yet"
          description="Add your subjects to organize timetables, exams, tasks, and weekly study targets."
          actionLabel="Add First Subject"
          onAction={openCreate}
        />
      ) : (
        <Animated.View entering={enterSection(1, isReducedMotion)} style={styles.list}>
          {subjects.map((sub, idx) => {
            const pal = SUBJECT_PALETTES[sub.color];
            const ratio =
              sub.targetHoursPerWeek > 0
                ? Math.min(1, sub.completedHoursThisWeek / sub.targetHoursPerWeek)
                : 0;
            const pct = Math.round(ratio * 100);

            return (
              <View key={sub.id}>
                <Pressable
                  onPress={() => openEdit(sub)}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { opacity: 0.78 },
                  ]}
                >
                  <View style={styles.rowTop}>
                    <View
                      style={[
                        styles.colorOrb,
                        { backgroundColor: pal.soft, borderColor: pal.border },
                      ]}
                    >
                      <View
                        style={[styles.innerDot, { backgroundColor: pal.hex }]}
                      />
                    </View>
                    <View style={styles.flex1}>
                      <View style={styles.titleRow}>
                        <Text style={styles.subName} numberOfLines={1}>
                          {sub.name}
                        </Text>
                        {sub.code ? (
                          <Badge label={sub.code} variant="neutral" />
                        ) : null}
                      </View>
                      {sub.teacher ? (
                        <View style={styles.teacherRow}>
                          <UserIcon size={11} color={colors.textSubtle} />
                          <Text style={styles.teacherText}>{sub.teacher}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.actions}>
                      <Pressable
                        onPress={() => openEdit(sub)}
                        hitSlop={10}
                        accessibilityLabel={`Edit ${sub.name}`}
                      >
                        <Pencil size={15} color={colors.textMuted} />
                      </Pressable>
                      <Pressable
                        onPress={() => setDeleteTarget(sub)}
                        hitSlop={10}
                        accessibilityLabel={`Delete ${sub.name}`}
                      >
                        <Trash2 size={15} color={colors.roseBright} />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.progressSection}>
                    <View style={styles.progressMeta}>
                      <Text style={styles.progressLabel}>
                        {sub.completedHoursThisWeek.toFixed(1)}h logged /{" "}
                        {sub.targetHoursPerWeek}h goal
                      </Text>
                      <Text style={[styles.pctText, { color: pal.bright }]}>
                        {pct}%
                      </Text>
                    </View>
                    <ProgressBar progress={ratio} height={4} color={pal.hex} />
                  </View>
                </Pressable>
                {idx < subjects.length - 1 ? <GlassDivider /> : null}
              </View>
            );
          })}
        </Animated.View>
      )}

      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? "Edit Subject" : "Add Subject"}
        subtitle="Set a weekly target to track study balance"
        footer={
          <PrimaryButton
            title={editing ? "Save Changes" : "Create Subject"}
            pill
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <GlassInput
          label="Subject Name"
          placeholder="Physics"
          value={name}
          onChangeText={setName}
        />
        <View style={styles.row2}>
          <GlassInput
            label="Code (Optional)"
            placeholder="PHY-101"
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            containerStyle={styles.flex1}
          />
          <GlassInput
            label="Weekly Hours"
            placeholder="6"
            value={targetHours}
            onChangeText={setTargetHours}
            keyboardType="decimal-pad"
            containerStyle={styles.flex1}
          />
        </View>
        <GlassInput
          label="Teacher / Mentor (Optional)"
          placeholder="Prof. Verma"
          value={teacher}
          onChangeText={setTeacher}
        />

        <View style={styles.colorPicker}>
          <Text style={styles.fieldLabel}>Accent Color</Text>
          <View style={styles.colorRow}>
            {SUBJECT_COLORS.map((key) => {
              const p = SUBJECT_PALETTES[key];
              const active = color === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    haptic.tick();
                    setColor(key);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={p.label}
                  style={[
                    styles.swatch,
                    { backgroundColor: p.hex },
                    active && styles.swatchActive,
                  ]}
                >
                  {active ? <Check size={16} color="#FFFFFF" strokeWidth={3} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {formError ? <Text style={styles.error}>{formError}</Text> : null}
      </BottomSheet>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete subject?"
        description={`Deleting "${deleteTarget?.name ?? ""}" will also remove linked timetable classes. Tasks and exams remain intact.`}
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
  summaryInner: { padding: spacing.xl, gap: 14 },
  summaryTop: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  summaryOverline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.cyan,
    letterSpacing: 1.25,
    marginBottom: 4,
  },
  summaryNums: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  summaryBig: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 28,
    color: colors.textPrimary,
    letterSpacing: -0.7,
  },
  summaryTarget: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  summaryPct: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 20,
    color: colors.cyan,
    fontVariant: ["tabular-nums"],
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  row: { paddingVertical: 16, gap: 12 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  colorOrb: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  innerDot: { width: 12, height: 12, borderRadius: 6 },
  flex1: { flex: 1 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  subName: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 16,
    color: colors.textPrimary,
    flexShrink: 1,
    letterSpacing: -0.2,
  },
  teacherRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  teacherText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  actions: { flexDirection: "row", gap: 14 },
  progressSection: { gap: 7 },
  progressMeta: { flexDirection: "row", justifyContent: "space-between" },
  progressLabel: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  pctText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  row2: { flexDirection: "row", gap: 10 },
  colorPicker: { gap: 8 },
  fieldLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  colorRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchActive: { borderWidth: 2.5, borderColor: "#FFFFFF" },
  error: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    color: colors.roseBright,
  },
});
