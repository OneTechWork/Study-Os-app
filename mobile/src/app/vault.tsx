import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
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
  AuroraBackdrop,
  Badge,
  BottomSheet,
  Button,
  Chip,
  ConfirmDialog,
  EmptyState,
  GlassInput,
  GlassSurface,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SegmentedRail,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useMotion } from "@/context/MotionContext";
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
import { haptic, motionEasing, motionSpring } from "@/theme/motion";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

const CATEGORIES: Array<{ value: VaultCategory; label: string }> = [
  { value: "formula", label: "Formula" },
  { value: "concept", label: "Concept" },
  { value: "mistake", label: "Mistake" },
];

export default function VaultScreen() {
  const { user } = useAuth();
  const { isReducedMotion } = useMotion();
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

  // 3D Flip + Confidence Swipe Flashcard Deck
  const [deckIds, setDeckIds] = useState<string[] | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const flipProgress = useSharedValue(0);
  const swipeX = useSharedValue(0);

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
    flipProgress.value = isReducedMotion
      ? isFlipped
        ? 180
        : 0
      : withTiming(isFlipped ? 180 : 0, {
          duration: 380,
          easing: motionEasing.calm,
        });
  }, [isFlipped, isReducedMotion, flipProgress]);

  const frontAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1100 },
      { rotateY: `${interpolate(flipProgress.value, [0, 180], [0, 180])}deg` },
    ],
    backfaceVisibility: "hidden",
  }));

  const backAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1100 },
      { rotateY: `${interpolate(flipProgress.value, [0, 180], [180, 360])}deg` },
    ],
    backfaceVisibility: "hidden",
  }));

  const swipeStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: swipeX.value },
      { rotate: `${swipeX.value * 0.03}deg` },
    ],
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
    const subName = subjects.find((s) => s.id === subjectId)?.name ?? "General";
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
          : `Added ${added.length} flashcards`,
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
      showToast("Card updated", "success");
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
      showToast("Card saved to Study Vault", "success");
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
        return [...parsed.items.filter((it) => !existingIds.has(it.id)), ...prev];
      });
      showToast(`Imported ${parsed.items.length} cards`, "success");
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
    swipeX.value = 0;
  };

  const activeDeckCard = useMemo(() => {
    if (!deckIds || deckIds.length === 0) return null;
    const id = deckIds[Math.min(cardIndex, deckIds.length - 1)];
    return items.find((i) => i.id === id) ?? null;
  }, [deckIds, cardIndex, items]);

  const setCardMastered = (id: string, mastered: boolean) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, mastered } : it)),
    );
  };

  const advanceDeck = (delta: number) => {
    if (!deckIds) return;
    setIsFlipped(false);
    setCardIndex((i) => Math.max(0, Math.min(deckIds.length - 1, i + delta)));
  };

  const handleSwipeDecision = (direction: "left" | "right") => {
    if (!activeDeckCard || !deckIds) return;
    if (direction === "right") {
      haptic.success();
      setCardMastered(activeDeckCard.id, true);
      showToast("Marked Mastered", "success");
    } else {
      haptic.tick();
      setCardMastered(activeDeckCard.id, false);
      showToast("Saved for Review", "info");
    }
    if (cardIndex < deckIds.length - 1) {
      advanceDeck(1);
    }
  };

  const cardSwipeGesture = Gesture.Pan()
    .activeOffsetX([-18, 18])
    .onUpdate((e) => {
      swipeX.value = Math.max(-180, Math.min(180, e.translationX));
    })
    .onEnd((e) => {
      if (e.translationX > 95) {
        runOnJS(handleSwipeDecision)("right");
      } else if (e.translationX < -95) {
        runOnJS(handleSwipeDecision)("left");
      }
      swipeX.value = withSpring(0, motionSpring.tactile);
    });

  return (
    <Screen
      scroll
      provideBlurTarget
      contentContainerStyle={styles.content}
      header={
        <AppHeader
          overline="RECALL DECK"
          title="Study Vault"
          subtitle={`${items.length} cards · ${masteredCount} mastered (offline)`}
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
      <View style={styles.actionBar}>
        <PrimaryButton
          title={`Practice (${filtered.length})`}
          pill
          size="sm"
          icon={<Play size={13} color="#FFFFFF" fill="#FFFFFF" />}
          onPress={startPractice}
          style={styles.flex2}
        />
        <SecondaryButton
          title="Import"
          pill
          size="sm"
          icon={<Upload size={13} color={colors.cyan} />}
          onPress={handleImport}
          style={styles.flex1}
        />
        <SecondaryButton
          title="Export"
          pill
          size="sm"
          icon={<Download size={13} color={colors.violetBright} />}
          onPress={handleExport}
          style={styles.flex1}
        />
      </View>

      <GlassInput
        placeholder="Search formulas, concepts, mistakes..."
        value={search}
        onChangeText={setSearch}
        leftIcon={<Search size={16} color={colors.textSubtle} />}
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

      <SegmentedRail<"all" | "learning" | "mastered">
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: "all", label: "All", count: items.length },
          { value: "learning", label: "Review", count: items.length - masteredCount },
          { value: "mastered", label: "Mastered", count: masteredCount },
        ]}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        <Chip label="All Decks" selected={catFilter === "all"} onPress={() => setCatFilter("all")} />
        {CATEGORIES.map((c) => (
          <Chip
            key={c.value}
            label={c.label}
            selected={catFilter === c.value}
            onPress={() => setCatFilter(c.value)}
          />
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Layers size={24} color={colors.emeraldBright} />}
          title="Study Vault is empty"
          description="Save formulas, tricky concepts, and exam mistakes. Practice offline with true 3D flip cards."
          actionLabel="Create First Card"
          onAction={openCreate}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((item) => (
            <GlassSurface
              key={item.id}
              material="obsidian"
              borderRadius={radius.xl}
              blurIntensity={0}
              contentStyle={styles.cardInner}
            >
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
                  {item.mastered ? <Badge label="Mastered" variant="emerald" /> : null}
                </View>
                <View style={styles.iconActions}>
                  <Pressable
                    onPress={() => {
                      haptic.tick();
                      setCardMastered(item.id, !item.mastered);
                    }}
                    hitSlop={8}
                  >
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
            </GlassSurface>
          ))}
        </View>
      )}

      {/* Editor Sheet */}
      <BottomSheet
        visible={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit Flashcard" : "Add to Study Vault"}
        subtitle="Stored privately on your phone · exportable as JSON"
        footer={
          <PrimaryButton
            title={
              editing
                ? "Save Changes"
                : editorMode === "bulk"
                  ? "Import Cards"
                  : "Save Card"
            }
            pill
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
          <GlassInput
            label="Paste one card per line (Front :: Back)"
            placeholder={"Gauss Law :: Φ = q_enclosed / ε₀\nDerivative of sin x :: cos x"}
            value={bulkRaw}
            onChangeText={setBulkRaw}
            multiline
            style={{ minHeight: 140 }}
          />
        ) : (
          <>
            <GlassInput
              label="Front (Question / Trigger)"
              placeholder="Work-Energy Theorem"
              value={front}
              onChangeText={setFront}
              multiline
            />
            <GlassInput
              label="Back (Answer / Formula / Solution)"
              placeholder="W_net = ΔK = ½mv² − ½mu²"
              value={back}
              onChangeText={setBack}
              multiline
            />
          </>
        )}
      </BottomSheet>

      {/* True 3D Flip + Confidence Swipe Modal */}
      <Modal
        visible={Boolean(deckIds && activeDeckCard)}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDeckIds(null)}
      >
        <GestureHandlerRootView style={styles.flex1}>
          <AuroraBackdrop intensity="focus">
            <View style={styles.deckRoot}>
              <View style={styles.deckHeader}>
                <View>
                  <Text style={styles.deckOverline}>FLASHCARD SESSION</Text>
                  <Text style={styles.deckCounter}>
                    Card {cardIndex + 1} of {deckIds?.length ?? 0}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setDeckIds(null)}
                  accessibilityLabel="Close flashcards"
                  hitSlop={10}
                  style={styles.closeOrb}
                >
                  <X size={19} color={colors.textPrimary} />
                </Pressable>
              </View>

              {activeDeckCard ? (
                <View style={styles.flipStage}>
                  <GestureDetector gesture={cardSwipeGesture}>
                    <Animated.View style={[styles.flipTouchable, swipeStyle]}>
                      <Pressable
                        onPress={() => {
                          haptic.tick();
                          setIsFlipped((v) => !v);
                        }}
                        style={styles.flex1}
                        accessibilityRole="button"
                        accessibilityLabel="Flip flashcard"
                      >
                        <Animated.View style={[styles.flipFace, styles.faceFront, frontAnimStyle]}>
                          <Badge label={activeDeckCard.category.toUpperCase()} variant="cyan" />
                          <Text style={styles.flipMainText}>{activeDeckCard.front}</Text>
                          <View style={styles.tapHintRow}>
                            <RotateCw size={13} color={colors.textMuted} />
                            <Text style={styles.tapHint}>Tap to flip · Swipe left/right</Text>
                          </View>
                        </Animated.View>

                        <Animated.View style={[styles.flipFace, styles.faceBack, backAnimStyle]}>
                          <Badge label="ANSWER" variant="emerald" />
                          <Text style={styles.flipMainText}>{activeDeckCard.back}</Text>
                          <Text style={styles.tapHint}>{activeDeckCard.subjectName}</Text>
                        </Animated.View>
                      </Pressable>
                    </Animated.View>
                  </GestureDetector>
                </View>
              ) : null}

              {activeDeckCard ? (
                <View style={styles.deckControls}>
                  <View style={styles.navRow}>
                    <SecondaryButton
                      title="Review Again"
                      pill
                      onPress={() => handleSwipeDecision("left")}
                      style={styles.flex1}
                    />
                    <Button
                      title={activeDeckCard.mastered ? "Mastered ✓" : "Mastered"}
                      pill
                      variant={activeDeckCard.mastered ? "emerald" : "primary"}
                      onPress={() => handleSwipeDecision("right")}
                      style={styles.flex1}
                    />
                  </View>
                  <View style={styles.navRow}>
                    <SecondaryButton
                      title="Prev"
                      pill
                      size="sm"
                      icon={<ChevronLeft size={16} color={colors.textPrimary} />}
                      disabled={cardIndex === 0}
                      onPress={() => advanceDeck(-1)}
                      style={styles.flex1}
                    />
                    <SecondaryButton
                      title="Next"
                      pill
                      size="sm"
                      rightIcon={<ChevronRight size={16} color={colors.textPrimary} />}
                      disabled={!deckIds || cardIndex >= deckIds.length - 1}
                      onPress={() => advanceDeck(1)}
                      style={styles.flex1}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          </AuroraBackdrop>
        </GestureHandlerRootView>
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
  content: { gap: spacing.md + 2, paddingBottom: spacing.xxxl },
  actionBar: { flexDirection: "row", gap: 8 },
  flex1: { flex: 1 },
  flex2: { flex: 1.5 },
  chipsScroll: { gap: 8, paddingVertical: 2 },
  list: { gap: 10 },
  cardInner: { padding: 16, gap: 8 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, flex: 1 },
  iconActions: { flexDirection: "row", gap: 12, alignItems: "center" },
  frontText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
    lineHeight: 21,
  },
  backText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  fieldGroup: { gap: 8 },
  fieldLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  deckRoot: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: 58,
    paddingBottom: 38,
    justifyContent: "space-between",
  },
  deckHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  deckOverline: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.cyan,
    letterSpacing: 1.3,
  },
  deckCounter: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  closeOrb: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  flipStage: { flex: 1, justifyContent: "center", alignItems: "center" },
  flipTouchable: { width: "100%", height: 348, position: "relative" },
  flipFace: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.xxl,
    borderWidth: 1,
    padding: spacing.xxl,
    justifyContent: "space-between",
    alignItems: "center",
  },
  faceFront: {
    backgroundColor: "rgba(15, 22, 44, 0.92)",
    borderColor: colors.borderStrong,
  },
  faceBack: {
    backgroundColor: "rgba(10, 32, 34, 0.92)",
    borderColor: "rgba(16, 185, 129, 0.38)",
  },
  flipMainText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 21,
    color: colors.textPrimary,
    textAlign: "center",
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  tapHintRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  tapHint: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  deckControls: { gap: 10 },
  navRow: { flexDirection: "row", gap: 10 },
});
