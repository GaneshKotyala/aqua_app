import { createClient } from "@supabase/supabase-js";
import { createDemoClient } from "@/demo/demo-core";
import * as SecureStore from "expo-secure-store";
import { AppState, Platform } from "react-native";

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");

/**
 * Session storage in the device keychain/keystore. SecureStore values are limited in size,
 * so the session JSON is split into chunks. On web we fall back to localStorage.
 */
const CHUNK = 1800;
const secureStorage = {
  async getItem(key: string) {
    if (Platform.OS === "web") return globalThis.localStorage?.getItem(key) ?? null;
    const n = Number(await SecureStore.getItemAsync(`${key}.n`));
    if (!n) return null;
    let out = "";
    for (let i = 0; i < n; i++) out += (await SecureStore.getItemAsync(`${key}.${i}`)) ?? "";
    return out;
  },
  async setItem(key: string, value: string) {
    if (Platform.OS === "web") return globalThis.localStorage?.setItem(key, value);
    const parts = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < parts; i++) await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
    await SecureStore.setItemAsync(`${key}.n`, String(parts));
  },
  async removeItem(key: string) {
    if (Platform.OS === "web") return globalThis.localStorage?.removeItem(key);
    const n = Number(await SecureStore.getItemAsync(`${key}.n`));
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
    await SecureStore.deleteItemAsync(`${key}.n`);
  },
};

/** Demo mode: no Supabase keys set, so the app shows read-only sample data (src/demo). */
export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;

function realClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { storage: secureStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
}
let demoUid: string | undefined;
export const supabase: ReturnType<typeof realClient> = DEMO_MODE
  ? (createDemoClient({ get: () => demoUid, set: (v) => { demoUid = v ?? undefined; } }) as unknown as ReturnType<typeof realClient>)
  : realClient();

// Refresh tokens only while the app is in the foreground.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function errorMessage(e: unknown): string {
  const err = e as { message?: string; code?: string } | null;
  if (!err?.message) return "Something went wrong";
  if (err.code === "42501" && /row-level security/i.test(err.message)) return "You do not have permission to do this.";
  return err.message;
}

/** Unwrap a Supabase response or throw (for React Query). */
export async function must<T>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(errorMessage(error));
  return data;
}
