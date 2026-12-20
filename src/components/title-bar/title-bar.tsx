import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import {
  IconBuildingStore,
  IconDeviceDesktop,
  IconMinus,
  IconMoon,
  IconSearch,
  IconSquare,
  IconSun,
} from "@tabler/icons-react";

import { useLayout } from "@/components/appearance/appearance-provider";
import { NAV_ITEMS, pageShortcut } from "@/components/navigation";
import { usePaletteGroups } from "@/hooks/use-command-registry";
import { useNavigation } from "@/hooks/use-navigation";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
  Command,
} from "@/components/ui/command";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { appWindow, isDesktop, modKey, platform, useWindowState } from "./use-app-window";
import { onWindowBarMouseDown, TrafficLightInset, WindowActions } from "./window-frame";

type TitleBarProps = {
  title?: string;
  subtitle?: string;
  /**
   * Leaves the bar out for full-window pages, whose own top bar carries the window frame (see
   * window-frame.tsx). The ⌘K palette still works.
   */
  hidden?: boolean;
};

export function TitleBar({ title = "POS", subtitle = "Main Register", hidden }: TitleBarProps) {
  const { focused } = useWindowState();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const layout = useLayout();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showControls = platform === "windows" || platform === "linux";

  if (hidden) return <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />;

  return (
    <>
      {/* Mouse-only window drag region; every control inside it is a real, focusable button. */}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <header
        onMouseDown={onWindowBarMouseDown}
        className={cn(
          "relative z-40 flex h-(--titlebar-height) shrink-0 items-center bg-sidebar select-none",
          layout.titleBarBorder && "border-b border-sidebar-border",
          "transition-opacity",
          !focused && "**:data-dim:opacity-55",
        )}
      >
        {/* Left: native traffic-light space on macOS, then app identity */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-3">
          <TrafficLightInset />
          <div data-dim className="flex min-w-0 items-center gap-2 transition-opacity">
            <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm">
              <IconBuildingStore className="size-3.5" stroke={2} />
            </div>
            <span className="truncate text-sm font-semibold tracking-tight">{title}</span>
            {subtitle && (
              <>
                <span className="text-muted-foreground/50">/</span>
                <span className="truncate text-sm text-muted-foreground">{subtitle}</span>
              </>
            )}
          </div>
        </div>

        {/* Center: omnibox-style search */}
        <div
          data-dim
          className="flex w-[min(440px,38vw)] shrink-0 justify-center transition-opacity"
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPaletteOpen(true)}
            className="w-full justify-start gap-2 font-normal text-muted-foreground"
          >
            <IconSearch className="size-3.5 shrink-0" />
            <span className="flex-1 truncate text-left">Search products, orders, actions…</span>
            <KbdGroup className="hidden sm:inline-flex">
              <Kbd className="h-4.5">{modKey}</Kbd>
              <Kbd className="h-4.5">K</Kbd>
            </KbdGroup>
          </Button>
        </div>

        {/* Right: theme, appearance and window controls */}
        <div className={cn("flex h-full flex-1 items-center justify-end", !showControls && "pr-3")}>
          <WindowActions />
        </div>
      </header>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  );
}

function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { setTheme } = useTheme();
  const { navigate } = useNavigation();
  const pageGroups = Object.entries(usePaletteGroups());
  const run = (fn: () => void) => () => {
    onOpenChange(false);
    fn();
  };
  // Screen commands often move focus (open a menu, focus a search box), so they run once the
  // palette has closed and handed focus back.
  const afterClose = useRef<(() => void) | null>(null);
  const runAfterClose = (fn: () => void) => () => {
    afterClose.current = fn;
    onOpenChange(false);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return;
        const fn = afterClose.current;
        afterClose.current = null;
        fn?.();
      }}
    >
      <Command>
        <CommandInput placeholder="Type a command or search…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Go to">
            {NAV_ITEMS.map((item) => {
              const n = pageShortcut(item.id);
              return (
                <CommandItem key={item.id} onSelect={run(() => navigate(item.id))}>
                  <item.icon /> {item.title}
                  {n && (
                    <CommandShortcut>
                      {platform === "macos" ? `⌘${n}` : `Ctrl+${n}`}
                    </CommandShortcut>
                  )}
                </CommandItem>
              );
            })}
          </CommandGroup>
          {pageGroups.map(([key, group]) => (
            <CommandGroup key={key} heading={group.heading}>
              {/* Only what can run right now, e.g. no "Clear selection" without a selection. */}
              {group.commands
                .filter((command) => !command.disabled)
                .map((command) => (
                  <CommandItem
                    key={command.id}
                    value={`${group.heading} ${command.label}`}
                    keywords={command.keywords}
                    onSelect={runAfterClose(command.run)}
                  >
                    {command.icon && <command.icon />} {command.label}
                    {command.shortcut && <CommandShortcut>{command.shortcut}</CommandShortcut>}
                  </CommandItem>
                ))}
            </CommandGroup>
          ))}
          <CommandGroup heading="Appearance">
            <CommandItem onSelect={run(() => setTheme("light"))}>
              <IconSun /> Light theme
            </CommandItem>
            <CommandItem onSelect={run(() => setTheme("dark"))}>
              <IconMoon /> Dark theme
            </CommandItem>
            <CommandItem onSelect={run(() => setTheme("system"))}>
              <IconDeviceDesktop /> System theme
            </CommandItem>
          </CommandGroup>
          {isDesktop && (
            <CommandGroup heading="Window">
              <CommandItem onSelect={run(appWindow.minimize)}>
                <IconMinus /> Minimize
                {platform === "macos" && <CommandShortcut>⌘M</CommandShortcut>}
              </CommandItem>
              <CommandItem onSelect={run(appWindow.toggleMaximize)}>
                <IconSquare /> Maximize / Restore
              </CommandItem>
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
