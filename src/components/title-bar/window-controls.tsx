import { cn } from "cn";
import { IconCopy, IconMinus, IconSquare, IconX, type Icon } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { useTooltipTitle } from "@/hooks/use-user-settings";
import { appWindow, type Platform } from "./use-app-window";

type Props = { platform: Platform; maximized: boolean; focused: boolean };

type Control = { label: string; icon: Icon; onClick: () => void; close?: boolean };

/** Minimize / maximize / close for Windows and Linux. macOS keeps its native traffic lights. */
export function WindowControls({ platform, maximized, focused }: Props) {
  const tooltipTitle = useTooltipTitle();
  const controls: Control[] = [
    { label: "Minimize", icon: IconMinus, onClick: appWindow.minimize },
    {
      label: maximized ? "Restore" : "Maximize",
      icon: maximized ? IconCopy : IconSquare,
      onClick: appWindow.toggleMaximize,
    },
    { label: "Close", icon: IconX, onClick: appWindow.close, close: true },
  ];

  if (platform === "windows") {
    // Windows 11 caption buttons: flat, full bar height, 46px wide, red close on hover.
    return (
      <div className={cn("flex h-full", !focused && "opacity-50")}>
        {controls.map(({ label, icon: Icon, onClick, close }) => (
          <Button
            key={label}
            variant="ghost"
            aria-label={label}
            title={tooltipTitle(label)}
            onClick={onClick}
            className={cn(
              "h-full w-11.5 rounded-none text-foreground/80 active:not-aria-[haspopup]:translate-y-0",
              close &&
                // dark:hover:bg-destructive outranks the ghost variant's own dark:hover:bg-muted/50.
                // oxlint-disable-next-line design/no-dark-variant
                "hover:bg-destructive hover:text-destructive-foreground dark:hover:bg-destructive",
            )}
          >
            <Icon className="size-4" stroke={1.25} />
          </Button>
        ))}
      </div>
    );
  }

  // Linux: small round buttons in the GNOME style.
  return (
    <div className={cn("flex items-center gap-2 pr-3 pl-1", !focused && "opacity-50")}>
      {controls.map(({ label, icon: Icon, onClick }) => (
        <Button
          key={label}
          variant="secondary"
          size="icon-xs"
          aria-label={label}
          title={tooltipTitle(label)}
          onClick={onClick}
          className="rounded-full"
        >
          <Icon stroke={2} />
        </Button>
      ))}
    </div>
  );
}
