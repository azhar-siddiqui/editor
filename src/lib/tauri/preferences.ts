import { isTauri } from "@tauri-apps/api/core";
import { LazyStore } from "@tauri-apps/plugin-store";

/*
 * Small key/value storage for user preferences (not data). In the desktop app it lives in
 * `preferences.json` in the app's data folder via the store plugin; in a plain browser
 * (`vp run dev`) it falls back to localStorage.
 */

const store = isTauri() ? new LazyStore("preferences.json", { autoSave: 200, defaults: {} }) : null;

const LOCAL_PREFIX = "pos-pref:";

export async function readPreference<T>(key: string): Promise<T | undefined> {
  if (store) return store.get<T>(key);
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + key);
    return raw === null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}

export async function writePreference(key: string, value: unknown): Promise<void> {
  if (store) {
    await store.set(key, value);
    return;
  }
  try {
    localStorage.setItem(LOCAL_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage unavailable: keep the value for this session only.
  }
}
