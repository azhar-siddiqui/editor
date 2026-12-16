import { createContext, useContext, useEffect } from "react";

import { DEFAULT_PAGE, NAV_ITEMS, type NavItem, type PageId } from "@/components/navigation";
import { usePersistedState } from "@/hooks/use-persisted-state";

type NavigationContextValue = {
  page: PageId;
  current: NavItem;
  navigate: (page: PageId) => void;
};

const NavigationContext = createContext<NavigationContextValue | null>(null);

/**
 * Which page is open. A small stand-in for a router: remembered across reloads, and
 * ⌘1–⌘9 (Ctrl elsewhere) jump to the pages in navigation order.
 */
export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [saved, navigate] = usePersistedState<PageId>("pos-page", DEFAULT_PAGE);
  const current = NAV_ITEMS.find((item) => item.id === saved) ?? NAV_ITEMS[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      const item = NAV_ITEMS[Number(e.key) - 1];
      if (!item || e.key === "0") return;
      e.preventDefault();
      navigate(item.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return (
    <NavigationContext.Provider value={{ page: current.id, current, navigate }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error("useNavigation must be used within <NavigationProvider>");
  return ctx;
}
