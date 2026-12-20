import type { MouseEvent } from "react";
import { IconMoon, IconSun } from "@tabler/icons-react";

import { AppearanceMenu } from "@/components/appearance/appearance-menu";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { appWindow, platform, useWindowState } from "./use-app-window";
import { WindowControls } from "./window-controls";

/**
 * The window frame's parts, shared by the title bar and by full-window pages (the editor) whose
 * own top bar stands in for it: dragging, room for macOS's traffic lights, and the right-hand
 * actions with the Windows/Linux window buttons.
 */

const INTERACTIVE = "button, a, input, textarea, select, [role='button'], [data-no-drag]";

/** Drag the window from any empty area of the bar; double-click zooms/maximizes. */
export function onWindowBarMouseDown(e: MouseEvent) {
  if (e.button !== 0 || (e.target as HTMLElement).closest(INTERACTIVE)) return;
  if (e.detail === 2) appWindow.toggleMaximize();
  else appWindow.startDragging();
}

/** Space for macOS's native traffic lights, which sit over the top-left corner. */
export function TrafficLightInset() {
  const { fullscreen } = useWindowState();
  if (platform !== "macos" || fullscreen) return null;
  return <div aria-hidden className="w-17 shrink-0" />;
}

/** Theme and appearance, then the window buttons on Windows and Linux. */
export function WindowActions() {
  const { maximized, focused } = useWindowState();
  const showControls = platform === "windows" || platform === "linux";

  return (
    <div className="flex h-full shrink-0 items-center">
      <div className="flex items-center gap-0.5">
        <ThemeButton />
        <AppearanceMenu />
      </div>
      {showControls && (
        <>
          <Separator
            orientation="vertical"
            className="mx-1 data-vertical:h-4 data-vertical:self-center"
          />
          <WindowControls platform={platform} maximized={maximized} focused={focused} />
        </>
      )}
    </div>
  );
}

function ThemeButton() {
  const { theme, setTheme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Toggle theme"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="text-muted-foreground"
          >
            {isDark ? <IconSun className="size-4" /> : <IconMoon className="size-4" />}
          </Button>
        }
      />
      <TooltipContent side="bottom">{isDark ? "Light mode" : "Dark mode"}</TooltipContent>
    </Tooltip>
  );
}
