import "react-native-url-polyfill/auto";
import * as SecureStore from "expo-secure-store";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Android Keystore / expo-secure-store has a ~2048-byte limit per item.
 * Supabase auth sessions (JWT + refresh token + user metadata) regularly exceed 2 KB.
 * This adapter transparently chunks large values across SecureStore keys on native
 * devices, keeping secrets hardware-encrypted without truncation errors.
 */
const CHUNK_SIZE = 1800;
const COUNT_SUFFIX = "__chunks";

function sanitizeKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, "_");
}

async function secureGetItem(rawKey: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(rawKey);
  }
  const key = sanitizeKey(rawKey);
  const countRaw = await SecureStore.getItemAsync(`${key}${COUNT_SUFFIX}`);
  if (!countRaw) {
    return SecureStore.getItemAsync(key);
  }
  const count = Number(countRaw);
  if (!Number.isInteger(count) || count <= 0) {
    return null;
  }
  const chunks: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const part = await SecureStore.getItemAsync(`${key}__${i}`);
    if (part === null) return null;
    chunks.push(part);
  }
  return chunks.join("");
}

async function secureRemoveItem(rawKey: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(rawKey);
    return;
  }
  const key = sanitizeKey(rawKey);
  const countRaw = await SecureStore.getItemAsync(`${key}${COUNT_SUFFIX}`);
  if (countRaw) {
    const count = Number(countRaw);
    if (Number.isInteger(count) && count > 0) {
      for (let i = 0; i < count; i += 1) {
        await SecureStore.deleteItemAsync(`${key}__${i}`).catch(() => undefined);
      }
    }
    await SecureStore.deleteItemAsync(`${key}${COUNT_SUFFIX}`).catch(() => undefined);
  }
  await SecureStore.deleteItemAsync(key).catch(() => undefined);
}

async function secureSetItem(rawKey: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(rawKey, value);
    return;
  }
  const key = sanitizeKey(rawKey);
  await secureRemoveItem(rawKey);

  if (value.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, value);
    return;
  }

  const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
  for (let i = 0; i < totalChunks; i += 1) {
    const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    await SecureStore.setItemAsync(`${key}__${i}`, slice);
  }
  await SecureStore.setItemAsync(`${key}${COUNT_SUFFIX}`, String(totalChunks));
}

export const chunkedSecureStorage = {
  getItem: secureGetItem,
  setItem: secureSetItem,
  removeItem: secureRemoveItem,
};

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.startsWith("http") &&
    !SUPABASE_URL.includes("YOUR_PROJECT_REF"),
);

const PLACEHOLDER_URL = "https://placeholder.supabase.co";
const PLACEHOLDER_KEY = "public-anon-placeholder-configure-env";

export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured ? SUPABASE_URL : PLACEHOLDER_URL,
  isSupabaseConfigured ? SUPABASE_ANON_KEY : PLACEHOLDER_KEY,
  {
    auth: {
      storage: chunkedSecureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

/**
 * Separate non-persistent implicit-flow client for password recovery emails
 * so links work reliably across devices and Gmail in-app browsers.
 */
export function createRecoveryClient(): SupabaseClient {
  return createClient(
    isSupabaseConfigured ? SUPABASE_URL : PLACEHOLDER_URL,
    isSupabaseConfigured ? SUPABASE_ANON_KEY : PLACEHOLDER_KEY,
    {
      auth: {
        flowType: "implicit",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
