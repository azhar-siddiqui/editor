import type { ReactNode } from "react";

import { TooltipProvider } from "@/components/ui/tooltip";
import { useUserSettings } from "@/hooks/use-user-settings";

/** Turns every tooltip in the app on or off, following the user's setting (Settings tab). */
export function AppTooltipProvider({ children }: { children: ReactNode }) {
  const enabled = useUserSettings((s) => s.tooltipsEnabled);
  return <TooltipProvider disabled={!enabled}>{children}</TooltipProvider>;
}
