import { useCallback, useState } from "react";

/**
 * useState that survives reloads, saved in localStorage under `key`.
 * The saved value is read synchronously on first render, so there's no flash of the default.
 */
export function usePersistedState<T>(key: string, defaultValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? defaultValue : (JSON.parse(saved) as T);
    } catch {
      return defaultValue;
    }
  });

  const setPersisted = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage unavailable: keep the value for this session only.
      }
    },
    [key],
  );

  return [value, setPersisted] as const;
}
