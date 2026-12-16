import { createContext, useContext, useEffect, useState } from "react";

import {
  applyAppearance,
  DEFAULT_APPEARANCE,
  LAYOUT_TRAITS,
  loadAppearance,
  saveAppearance,
  type Appearance,
} from "./appearance";

type AppearanceContextValue = {
  appearance: Appearance;
  setAppearance: (patch: Partial<Appearance>) => void;
  resetAppearance: () => void;
};

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setState] = useState<Appearance>(loadAppearance);

  useEffect(() => {
    applyAppearance(appearance);
    saveAppearance(appearance);
  }, [appearance]);

  const value: AppearanceContextValue = {
    appearance,
    setAppearance: (patch) => setState((a) => ({ ...a, ...patch })),
    resetAppearance: () => setState(DEFAULT_APPEARANCE),
  };

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useAppearance must be used within <AppearanceProvider>");
  return ctx;
}

/** How the current layout shapes the app shell (sidebar variant, borders, toggles). */
export function useLayout() {
  const { appearance } = useAppearance();
  return { id: appearance.layout, ...LAYOUT_TRAITS[appearance.layout] };
}
