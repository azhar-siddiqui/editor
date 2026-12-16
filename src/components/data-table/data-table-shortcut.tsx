import type { ReactElement, ReactNode } from "react";

import { modKey, platform } from "@/components/title-bar/use-app-window";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { TableShortcut } from "@/hooks/use-table-keyboard";

const isMac = platform === "macos";

/** Key caps for a shortcut: `⇧ ⌘ F` on macOS, `Ctrl Shift F` elsewhere. */
export function ShortcutKbd({
  shortcut,
  className,
}: {
  shortcut: TableShortcut;
  className?: string;
}) {
  const keys = [
    ...(shortcut.mod ? [modKey] : []),
    ...(shortcut.shift ? [isMac ? "⇧" : "Shift"] : []),
    shortcut.label ?? shortcut.key.toUpperCase(),
  ];
  // macOS lists modifiers in ⇧⌘ order.
  if (isMac && shortcut.mod && shortcut.shift) keys.splice(0, 2, "⇧", "⌘");
  return (
    <KbdGroup className={className}>
      {keys.map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
    </KbdGroup>
  );
}

/**
 * Wraps a trigger (a Button, or a PopoverTrigger / DropdownMenuTrigger rendering one) in a
 * tooltip that names the action and, if it has one, its shortcut.
 */
export function ShortcutTooltip({
  label,
  shortcut,
  children,
}: {
  label: string;
  shortcut?: TableShortcut;
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent className="flex items-center gap-2">
        {label}
        {shortcut && <ShortcutKbd shortcut={shortcut} />}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * A toolbar button's text. In a narrow toolbar (under 48rem, see `TOOLBAR_CLASS`) the button
 * shows only its icon; the text stays as its accessible name and the tooltip shows it.
 */
export function ToolbarLabel({ children }: { children: ReactNode }) {
  return <span className="truncate @max-3xl/toolbar:sr-only">{children}</span>;
}

/** Root of a table toolbar: a size container, so its buttons can go icon-only when narrow. */
export const TOOLBAR_CLASS = "@container/toolbar flex items-start justify-between gap-2";
