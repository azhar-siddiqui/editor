import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UserSettings {
  /** Show a hint when pointing at or focusing a control. */
  tooltipsEnabled: boolean;
}

export const DEFAULT_USER_SETTINGS: UserSettings = { tooltipsEnabled: false };

interface UserSettingsStore extends UserSettings {
  set: (patch: Partial<UserSettings>) => void;
  reset: () => void;
}

/** The user's own app preferences, separate from the document's settings. Kept on this device. */
export const useUserSettings = create<UserSettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_USER_SETTINGS,
      set: (patch) => set(patch),
      reset: () => set(DEFAULT_USER_SETTINGS),
    }),
    {
      name: "editor-user-settings",
      partialize: ({ set: _set, reset: _reset, ...settings }) => settings,
    },
  ),
);

/**
 * For controls that use the browser's `title` instead of a Tooltip: returns the text only while
 * the user has tooltips on, e.g. `title={tooltipTitle("Paper size")}`.
 */
export function useTooltipTitle() {
  const enabled = useUserSettings((s) => s.tooltipsEnabled);
  return (text: string | undefined) => (enabled ? text : undefined);
}
