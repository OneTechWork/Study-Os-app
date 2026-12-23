import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  BookOpen,
  Check,
  Pencil,
  Plus,
  Trash2,
  User as UserIcon,
} from "lucide-react-native";
import {
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  ConfirmDialog,
  EmptyState,
  GlassCard,
  Input,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { createSubject, deleteSubject, updateSubject } from "@/lib/api";
import type { StudySubject } from "@/types";
import {
  colors,
  radius,
  spacing,
  SUBJECT_COLORS,
  SUBJECT_PALETTES,
  type SubjectColor,
} from "@/theme/tokens";

export default function SubjectsScreen() {
  const { user } = useAuth();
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
      showToast(editing ? "Subject updated!" : "Subject added!", "success");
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
      showToast("Subject removed.", "info");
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

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={() => refreshWorkspace()}
      contentContainerStyle={styles.content}
    >
      <AppHeader
        title="Subjects"
        subtitle={`${subjects.length} active · ${totalLogged.toFixed(1)}h / ${totalWeeklyTarget.toFixed(1)}h this week`}
        rightSlot={
          <Button
            title="Add"
            size="sm"
            icon={<Plus size={16} color="#fff" />}
            onPress={openCreate}
          />
        }
      />

      {subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={24} color={colors.violetBright} />}
          title="No subjects yet"
          description="Add your subjects to organize timetables, exams, tasks, and weekly study targets."
          actionLabel="Add First Subject"
          onAction={openCreate}
        />
      ) : (
        <View style={styles.list}>
          {subjects.map((sub) => {
            const pal = SUBJECT_PALETTES[sub.color];
            const pct =
              sub.targetHoursPerWeek > 0
                ? Math.min(
                    100,
                    Math.round(
                      (sub.completedHoursThisWeek / sub.targetHoursPerWeek) * 100,
                    ),
                  )
                : 0;
            return (
              <GlassCard key={sub.id} style={styles.card}>
                <View style={styles.cardTop}>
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
                      {sub.code ? <Badge label={sub.code} variant="neutral" /> : null}
                    </View>
                    {sub.teacher ? (
                      <View style={styles.teacherRow}>
                        <UserIcon size={12} color={colors.textSubtle} />
                        <Text style={styles.teacherText}>{sub.teacher}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.actions}>
                    <Pressable onPress={() => openEdit(sub)} hitSlop={8}>
                      <Pencil size={16} color={colors.textMuted} />
                    </Pressable>
                    <Pressable
                      onPress={() => setDeleteTarget(sub)}
                      hitSlop={8}
                    >
                      <Trash2 size={16} color={colors.roseBright} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.progressSection}>
                  <View style={styles.progressMeta}>
                    <Text style={styles.progressLabel}>
                      {sub.completedHoursThisWeek.toFixed(1)}h logged /{" "}
                      {sub.targetHoursPerWeek}h target
                    </Text>
                    <Text style={[styles.pctText, { color: pal.bright }]}>
                      {pct}%
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${pct}%`, backgroundColor: pal.hex },
                      ]}
                    />
                  </View>
                </View>
              </GlassCard>
            );
          })}
        </View>
      )}

      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? "Edit Subject" : "Add Subject"}
        subtitle="Set a weekly target to track study balance"
        footer={
          <Button
            title={editing ? "Save Changes" : "Create Subject"}
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <Input
          label="Subject Name"
          placeholder="Physics"
          value={name}
          onChangeText={setName}
        />
        <View style={styles.row2}>
          <Input
            label="Code (Optional)"
            placeholder="PHY-101"
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            containerStyle={styles.flex1}
          />
          <Input
            label="Weekly Hours"
            placeholder="6"
            value={targetHours}
            onChangeText={setTargetHours}
            keyboardType="decimal-pad"
            containerStyle={styles.flex1}
          />
        </View>
        <Input
          label="Teacher / Mentor (Optional)"
          placeholder="Prof. Verma"
          value={teacher}
          onChangeText={setTeacher}
        />

        <View style={styles.colorPicker}>
          <Text style={styles.fieldLabel}>Color Accent</Text>
          <View style={styles.colorRow}>
            {SUBJECT_COLORS.map((key) => {
              const p = SUBJECT_PALETTES[key];
              const active = color === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setColor(key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={p.label}
                  style={[
                    styles.swatch,
                    { backgroundColor: p.hex },
                    active && styles.swatchActive,
                  ]}
                >
                  {active ? <Check size={16} color="#fff" /> : null}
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
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  list: { gap: 10 },
  card: { gap: 14 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  colorOrb: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  innerDot: { width: 14, height: 14, borderRadius: 7 },
  flex1: { flex: 1 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  subName: { fontSize: 16, fontWeight: "700", color: colors.textPrimary, flexShrink: 1 },
  teacherRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  teacherText: { fontSize: 12, color: colors.textMuted },
  actions: { flexDirection: "row", gap: 14 },
  progressSection: { gap: 6 },
  progressMeta: { flexDirection: "row", justifyContent: "space-between" },
  progressLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "500" },
  pctText: { fontSize: 12, fontWeight: "800", fontVariant: ["tabular-nums"] },
  track: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 4 },
  row2: { flexDirection: "row", gap: 10 },
  colorPicker: { gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  colorRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchActive: { borderWidth: 2.5, borderColor: "#fff" },
  error: { fontSize: 12, color: colors.roseBright, fontWeight: "600" },
});
