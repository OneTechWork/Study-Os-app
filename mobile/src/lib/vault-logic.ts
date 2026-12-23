import type { VaultCategory, VaultItem } from "@/types";
import { generateUuidV4 } from "./date-utils";

const VALID_CATEGORIES = new Set<VaultCategory>(["formula", "concept", "mistake"]);

export function normalizeVaultCategory(raw: unknown): VaultCategory {
  if (typeof raw === "string" && VALID_CATEGORIES.has(raw as VaultCategory)) {
    return raw as VaultCategory;
  }
  return "concept";
}

export function parseBulkVaultInput(params: {
  rawText: string;
  subjectId: string | null;
  subjectName: string;
  category: VaultCategory;
}): { items: VaultItem[]; skippedLines: number } {
  const lines = params.rawText.split(/\r?\n/);
  const items: VaultItem[] = [];
  let skippedLines = 0;
  const now = new Date().toISOString();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const sepIdx = trimmed.indexOf("::");
    if (sepIdx === -1) {
      skippedLines += 1;
      continue;
    }
    const front = trimmed.slice(0, sepIdx).trim();
    const back = trimmed.slice(sepIdx + 2).trim();
    if (!front || !back) {
      skippedLines += 1;
      continue;
    }
    items.push({
      id: generateUuidV4(),
      subjectId: params.subjectId,
      subjectName: params.subjectName || "General",
      category: params.category,
      front,
      back,
      mastered: false,
      createdAt: now,
      updatedAt: now,
    });
  }

  return { items, skippedLines };
}

export function parseVaultImportJson(rawJson: string): {
  ok: true;
  items: VaultItem[];
} | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === "object" &&
          Array.isArray((parsed as { items?: unknown }).items)
        ? (parsed as { items: unknown[] }).items
        : null;

    if (!list) {
      return { ok: false, error: "Invalid backup JSON format. Expected an items array." };
    }

    const now = new Date().toISOString();
    const items: VaultItem[] = list
      .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === "object"))
      .map((it) => ({
        id: typeof it.id === "string" && it.id ? it.id : generateUuidV4(),
        subjectId: typeof it.subjectId === "string" ? it.subjectId : null,
        subjectName:
          typeof it.subjectName === "string" && it.subjectName.trim()
            ? it.subjectName.trim()
            : "General",
        category: normalizeVaultCategory(it.category),
        front: typeof it.front === "string" ? it.front.trim() : "",
        back: typeof it.back === "string" ? it.back.trim() : "",
        mastered: Boolean(it.mastered),
        createdAt: typeof it.createdAt === "string" ? it.createdAt : now,
        updatedAt: typeof it.updatedAt === "string" ? it.updatedAt : now,
      }))
      .filter((it) => it.front.length > 0 && it.back.length > 0);

    if (items.length === 0) {
      return { ok: false, error: "No valid flashcards found in that file." };
    }

    return { ok: true, items };
  } catch {
    return { ok: false, error: "Unable to parse JSON backup file." };
  }
}
