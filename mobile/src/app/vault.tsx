import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Layers,
  Pencil,
  Play,
  Plus,
  RotateCw,
  Search,
  Trash2,
  Upload,
  X,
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
import { generateUuidV4, getDateKeyInTimeZone } from "@/lib/date-utils";
import {
  loadVaultItems,
  parseBulkVaultInput,
  parseVaultImportJson,
  saveVaultItems,
} from "@/lib/vault-storage";
import type { VaultCategory, VaultItem } from "@/types";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";

const CATEGORIES: Array<{ value: VaultCategory; label: string }> = [
  { value: "formula", label: "Formula" },
  { value: "concept", label: "Concept" },
  { value: "mistake", label: "Mistake" },
];

export default function VaultScreen() {
  const { user } = useAuth();
  const { subjects, timeZone } = useWorkspace();
  const { showToast } = useToast();

  const [items, setItems] = useState<VaultItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | VaultCategory>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "learning" | "mastered">("all");

  // Editor modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"single" | "bulk">("single");
  const [editing, setEditing] = useState<VaultItem | null>(null);
  const [category, setCategory] = useState<VaultCategory>("formula");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [bulkRaw, setBulkRaw] = useState("");

  // 3D Flip Flashcard Deck (snapshotted deckIds!)
  const [deckIds, setDeckIds] = useState<string[] | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const flipProgress = useSharedValue(0);

  const [deleteTarget, setDeleteTarget] = useState<VaultItem | null>(null);

  useEffect(() => {
    let active = true;
    loadVaultItems(user?.id ?? "").then((loaded) => {
      if (!active) return;
      setItems(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!hydrated || !user?.id) return;
    saveVaultItems(user.id, items).catch(() => undefined);
  }, [items, hydrated, user?.id]);

  useEffect(() => {
    flipProgress.value = withTiming(isFlipped ? 180 : 0, { duration: 360 });
  }, [isFlipped, flipProgress]);

  const frontAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1000 },
      { rotateY: `${interpolate(flipProgress.value, [0, 180], [0, 180])}deg` },
    ],
    backfaceVisibility: "hidden",
  }));

  const backAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1000 },
      { rotateY: `${interpolate(flipProgress.value, [0, 180], [180, 360])}deg` },
    ],
    backfaceVisibility: "hidden",
  }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (catFilter !== "all" && it.category !== catFilter) return false;
      if (statusFilter === "mastered" && !it.mastered) return false;
      if (statusFilter === "learning" && it.mastered) return false;
      if (
        q &&
        !it.front.toLowerCase().includes(q) &&
        !it.back.toLowerCase().includes(q) &&
        !it.subjectName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, search, catFilter, statusFilter]);

  const masteredCount = items.filter((i) => i.mastered).length;

  const openCreate = () => {
    setEditing(null);
    setEditorMode("single");
    setCategory("formula");
    setSubjectId(subjects[0]?.id ?? null);
    setFront("");
    setBack("");
    setBulkRaw("");
    setEditorOpen(true);
  };

  const openEdit = (item: VaultItem) => {
    setEditing(item);
    setEditorMode("single");
    setCategory(item.category);
    setSubjectId(item.subjectId);
    setFront(item.front);
    setBack(item.back);
    setEditorOpen(true);
  };

  const handleSave = () => {
    const subName =
      subjects.find((s) => s.id === subjectId)?.name ?? "General";
    const now = new Date().toISOString();

    if (editorMode === "bulk" && !editing) {
      const { items: added, skippedLines } = parseBulkVaultInput({
        rawText: bulkRaw,
        subjectId,
        subjectName: subName,
        category,
      });
      if (added.length === 0) {
        showToast("Use format: Question :: Answer (one per line).", "error");
        return;
      }
      setItems((prev) => [...added, ...prev]);
      setEditorOpen(false);
      showToast(
        skippedLines > 0
          ? `Added ${added.length} cards (${skippedLines} skipped lines).`
          : `Added ${added.length} flashcards!`,
        "success",
      );
      return;
    }

    if (!front.trim() || !back.trim()) {
      showToast("Enter both front question and back answer.", "error");
      return;
    }

    if (editing) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === editing.id
            ? {
                ...it,
                category,
                subjectId,
                subjectName: subName,
                front: front.trim(),
                back: back.trim(),
                updatedAt: now,
              }
            : it,
        ),
      );
      showToast("Card updated!", "success");
    } else {
      setItems((prev) => [
        {
          id: generateUuidV4(),
          category,
          subjectId,
          subjectName: subName,
          front: front.trim(),
          back: back.trim(),
          mastered: false,
          createdAt: now,
          updatedAt: now,
        },
        ...prev,
      ]);
      showToast("Card saved to Study Vault!", "success");
    }
    setEditorOpen(false);
  };

  const handleExport = async () => {
    if (items.length === 0) {
      showToast("No cards to export yet.", "info");
      return;
    }
    try {
      const dateStr = getDateKeyInTimeZone(new Date(), timeZone);
      const file = new File(Paths.cache, `studyos-vault-${dateStr}.json`);
      file.write(JSON.stringify({ exportedAt: new Date().toISOString(), items }, null, 2));
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        showToast("File sharing unavailable on this device.", "error");
        return;
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: "Export Study Vault Backup",
      });
    } catch {
      showToast("Unable to export Study Vault JSON.", "error");
    }
  };

  const handleImport = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
      });
      if (pick.canceled || !pick.assets?.[0]?.uri) return;
      const pickedFile = new File(pick.assets[0].uri);
      const raw = await pickedFile.text();
      const parsed = parseVaultImportJson(raw);
      if (!parsed.ok) {
        showToast(parsed.error, "error");
        return;
      }
      setItems((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const merged = [
          ...parsed.items.filter((it) => !existingIds.has(it.id)),
          ...prev,
        ];
        return merged;
      });
      showToast(`Imported ${parsed.items.length} cards!`, "success");
    } catch {
      showToast("Unable to read JSON file.", "error");
    }
  };

  const startPractice = () => {
    if (filtered.length === 0) {
      showToast("Add or filter cards to start practice.", "info");
      return;
    }
    setDeckIds(filtered.map((it) => it.id));
    setCardIndex(0);
    setIsFlipped(false);
  };

  const activeDeckCard = useMemo(() => {
    if (!deckIds || deckIds.length === 0) return null;
    const id = deckIds[Math.min(cardIndex, deckIds.length - 1)];
    return items.find((i) => i.id === id) ?? null;
  }, [deckIds, cardIndex, items]);

  const toggleMastery = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, mastered: !it.mastered } : it)),
    );
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <AppHeader
        title="Study Vault"
        subtitle={`${items.length} cards · ${masteredCount} mastered (device storage)`}
        rightSlot={
          <Button
            title="Add"
            size="sm"
            icon={<Plus size={15} color="#fff" />}
            onPress={openCreate}
          />
        }
      />

      {/* Action Bar */}
      <View style={styles.actionBar}>
        <Button
          title={`Practice (${filtered.length})`}
          size="sm"
          icon={<Play size={14} color="#fff" />}
          onPress={startPractice}
          style={styles.flex2}
        />
        <Button
          title="Import"
          size="sm"
          variant="secondary"
          icon={<Upload size={14} color={colors.cyan} />}
          onPress={handleImport}
          style={styles.flex1}
        />
        <Button
          title="Export"
          size="sm"
          variant="secondary"
          icon={<Download size={14} color={colors.violetBright} />}
          onPress={handleExport}
          style={styles.flex1}
        />
      </View>

      <Input
        placeholder="Search questions, formulas, answers..."
        value={search}
        onChangeText={setSearch}
        leftIcon={<Search size={16} color={colors.textMuted} />}
        rightSlot={
          search ? (
            <Pressable
              onPress={() => setSearch("")}
              accessibilityLabel="Clear search"
              hitSlop={8}
            >
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null
        }
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
        <Chip label="All" selected={catFilter === "all"} onPress={() => setCatFilter("all")} />
        {CATEGORIES.map((c) => (
          <Chip
            key={c.value}
            label={c.label}
            selected={catFilter === c.value}
            onPress={() => setCatFilter(c.value)}
          />
        ))}
        <Chip
          label="Learning"
          selected={statusFilter === "learning"}
          onPress={() =>
            setStatusFilter(statusFilter === "learning" ? "all" : "learning")
          }
        />
        <Chip
          label="Mastered"
          selected={statusFilter === "mastered"}
          onPress={() =>
            setStatusFilter(statusFilter === "mastered" ? "all" : "mastered")
          }
        />
      </ScrollView>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Layers size={24} color={colors.emeraldBright} />}
          title="Your Study Vault is empty"
          description="Store formulas, key concepts, and tricky mistakes. Revise with true 3D flip recall cards."
          actionLabel="Create First Card"
          onAction={openCreate}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((item) => (
            <GlassCard key={item.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.badgeRow}>
                  <Badge
                    label={item.category}
                    variant={
                      item.category === "mistake"
                        ? "rose"
                        : item.category === "formula"
                          ? "cyan"
                          : "violet"
                    }
                  />
                  <Badge label={item.subjectName} variant="neutral" />
                  {item.mastered ? (
                    <Badge label="Mastered" variant="emerald" />
                  ) : null}
                </View>
                <View style={styles.iconActions}>
                  <Pressable onPress={() => toggleMastery(item.id)} hitSlop={8}>
                    <CheckCircle2
                      size={17}
                      color={item.mastered ? colors.emeraldBright : colors.textSubtle}
                    />
                  </Pressable>
                  <Pressable onPress={() => openEdit(item)} hitSlop={8}>
                    <Pencil size={15} color={colors.textMuted} />
                  </Pressable>
                  <Pressable onPress={() => setDeleteTarget(item)} hitSlop={8}>
                    <Trash2 size={15} color={colors.roseBright} />
                  </Pressable>
                </View>
              </View>
              <Text style={styles.frontText}>{item.front}</Text>
              <Text style={styles.backText} numberOfLines={3}>
                {item.back}
              </Text>
            </GlassCard>
          ))}
        </View>
      )}

      {/* Editor Sheet (Single + Bulk) */}
      <BottomSheet
        visible={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit Flashcard" : "Add to Study Vault"}
        subtitle="Stored privately on your phone · exportable as JSON"
        footer={
          <Button
            title={
              editing
                ? "Save Changes"
                : editorMode === "bulk"
                  ? "Import Cards"
                  : "Save Card"
            }
            onPress={handleSave}
            size="lg"
            fullWidth
          />
        }
      >
        {!editing ? (
          <View style={styles.modeRow}>
            <Chip
              label="Single Card"
              selected={editorMode === "single"}
              onPress={() => setEditorMode("single")}
            />
            <Chip
              label="Bulk Paste (Q :: A)"
              selected={editorMode === "bulk"}
              onPress={() => setEditorMode("bulk")}
            />
          </View>
        ) : null}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Category</Text>
          <View style={styles.modeRow}>
            {CATEGORIES.map((c) => (
              <Chip
                key={c.value}
                label={c.label}
                selected={category === c.value}
                onPress={() => setCategory(c.value)}
              />
            ))}
          </View>
        </View>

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

        {editorMode === "bulk" && !editing ? (
          <Input
            label="Paste one card per line (Front :: Back)"
            placeholder={"Gauss Law :: Φ = q_enclosed / ε₀\nDerivative of sin x :: cos x"}
            value={bulkRaw}
            onChangeText={setBulkRaw}
            multiline
            style={{ minHeight: 140 }}
          />
        ) : (
          <>
            <Input
              label="Front (Question / Trigger)"
              placeholder="Work-Energy Theorem"
              value={front}
              onChangeText={setFront}
              multiline
            />
            <Input
              label="Back (Answer / Formula / Solution)"
              placeholder="W_net = ΔK = ½mv² − ½mu²"
              value={back}
              onChangeText={setBack}
              multiline
            />
          </>
        )}
      </BottomSheet>

      {/* True 3D Y-Axis Flip Flashcard Modal */}
      <Modal
        visible={Boolean(deckIds && activeDeckCard)}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setDeckIds(null)}
      >
        <View style={styles.deckRoot}>
          <View style={styles.deckHeader}>
            <Text style={styles.deckCounter}>
              Card {cardIndex + 1} of {deckIds?.length ?? 0}
            </Text>
            <Pressable
              onPress={() => setDeckIds(null)}
              accessibilityLabel="Close flashcards"
              hitSlop={10}
              style={styles.closeOrb}
            >
              <X size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          {activeDeckCard ? (
            <View style={styles.flipStage}>
              <Pressable
                onPress={() => setIsFlipped((v) => !v)}
                style={styles.flipTouchable}
                accessibilityRole="button"
                accessibilityLabel="Flip flashcard"
              >
                {/* Front Face */}
                <Animated.View style={[styles.flipFace, styles.faceFront, frontAnimStyle]}>
                  <Badge label={activeDeckCard.category.toUpperCase()} variant="cyan" />
                  <Text style={styles.flipMainText}>{activeDeckCard.front}</Text>
                  <View style={styles.tapHintRow}>
                    <RotateCw size={14} color={colors.textMuted} />
                    <Text style={styles.tapHint}>Tap to reveal answer</Text>
                  </View>
                </Animated.View>

                {/* Back Face */}
                <Animated.View style={[styles.flipFace, styles.faceBack, backAnimStyle]}>
                  <Badge label="ANSWER" variant="emerald" />
                  <Text style={styles.flipMainText}>{activeDeckCard.back}</Text>
                  <Text style={styles.tapHint}>{activeDeckCard.subjectName}</Text>
                </Animated.View>
              </Pressable>
            </View>
          ) : null}

          {activeDeckCard ? (
            <View style={styles.deckControls}>
              <Button
                title={activeDeckCard.mastered ? "Mastered ✓" : "Mark Mastered"}
                variant={activeDeckCard.mastered ? "emerald" : "outline"}
                onPress={() => toggleMastery(activeDeckCard.id)}
                fullWidth
              />
              <View style={styles.navRow}>
                <Button
                  title="Prev"
                  variant="secondary"
                  icon={<ChevronLeft size={18} color={colors.textPrimary} />}
                  disabled={cardIndex === 0}
                  onPress={() => {
                    setIsFlipped(false);
                    setCardIndex((i) => Math.max(0, i - 1));
                  }}
                  style={styles.flex1}
                />
                <Button
                  title="Next"
                  rightIcon={<ChevronRight size={18} color="#fff" />}
                  disabled={!deckIds || cardIndex >= deckIds.length - 1}
                  onPress={() => {
                    setIsFlipped(false);
                    setCardIndex((i) =>
                      deckIds ? Math.min(deckIds.length - 1, i + 1) : i,
                    );
                  }}
                  style={styles.flex1}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete flashcard?"
        description="Remove this card permanently from your Study Vault?"
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) {
            setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  actionBar: { flexDirection: "row", gap: 8 },
  flex1: { flex: 1 },
  flex2: { flex: 1.5 },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  list: { gap: 10 },
  card: { gap: 8 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, flex: 1 },
  iconActions: { flexDirection: "row", gap: 12, alignItems: "center" },
  frontText: { fontSize: 15, fontWeight: "700", color: colors.textPrimary, lineHeight: 21 },
  backText: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  deckRoot: {
    flex: 1,
    backgroundColor: colors.canvas,
    paddingHorizontal: spacing.xl,
    paddingTop: 54,
    paddingBottom: 34,
    justifyContent: "space-between",
  },
  deckHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  deckCounter: { fontSize: 15, fontWeight: "700", color: colors.textSecondary },
  closeOrb: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  flipStage: { flex: 1, justifyContent: "center", alignItems: "center" },
  flipTouchable: { width: "100%", height: 340, position: "relative" },
  flipFace: {
    position: "absolute",
    inset: 0,
    borderRadius: radius.xxl,
    borderWidth: 1,
    padding: spacing.xxl,
    justifyContent: "space-between",
    alignItems: "center",
  },
  faceFront: {
    backgroundColor: "#0F1733",
    borderColor: colors.borderStrong,
  },
  faceBack: {
    backgroundColor: "#0B2527",
    borderColor: "rgba(16, 185, 129, 0.42)",
  },
  flipMainText: {
    fontSize: 21,
    fontWeight: "700",
    color: colors.textPrimary,
    textAlign: "center",
    lineHeight: 30,
  },
  tapHintRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  tapHint: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
  deckControls: { gap: 12 },
  navRow: { flexDirection: "row", gap: 10 },
});
