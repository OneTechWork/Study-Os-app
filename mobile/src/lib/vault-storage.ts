import AsyncStorage from "@react-native-async-storage/async-storage";
import type { VaultItem } from "@/types";
import { generateUuidV4 } from "./date-utils";
import { normalizeVaultCategory } from "./vault-logic";

export { parseBulkVaultInput, parseVaultImportJson } from "./vault-logic";

function getVaultKey(userId: string): string {
  return `studyos_vault_v1_${userId || "guest"}`;
}

export async function loadVaultItems(userId: string): Promise<VaultItem[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(getVaultKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === "object"))
      .map((it) => ({
        id: typeof it.id === "string" && it.id ? it.id : generateUuidV4(),
        subjectId: typeof it.subjectId === "string" ? it.subjectId : null,
        subjectName:
          typeof it.subjectName === "string" && it.subjectName.trim()
            ? it.subjectName.trim()
            : "General",
        category: normalizeVaultCategory(it.category),
        front: typeof it.front === "string" ? it.front : "",
        back: typeof it.back === "string" ? it.back : "",
        mastered: Boolean(it.mastered),
        createdAt:
          typeof it.createdAt === "string" ? it.createdAt : new Date().toISOString(),
        updatedAt:
          typeof it.updatedAt === "string" ? it.updatedAt : new Date().toISOString(),
      }))
      .filter((it) => it.front.trim().length > 0 && it.back.trim().length > 0);
  } catch {
    return [];
  }
}

export async function saveVaultItems(userId: string, items: VaultItem[]): Promise<void> {
  if (!userId) return;
  await AsyncStorage.setItem(getVaultKey(userId), JSON.stringify(items));
}

export async function clearVaultItems(userId: string): Promise<void> {
  if (!userId) return;
  await AsyncStorage.removeItem(getVaultKey(userId));
}
