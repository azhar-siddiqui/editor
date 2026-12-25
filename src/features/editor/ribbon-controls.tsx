import { IconChevronDown, type Icon } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { cn } from "cn";

import { modKey } from "@/components/title-bar/use-app-window";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Keys after the platform modifier, e.g. `["B"]` → ⌘ B, `["Shift", "X"]` → ⌘ Shift X. */
export type Shortcut = string[];

export function ShortcutKeys({ keys }: { keys: Shortcut }) {
  return (
    <KbdGroup>
      {[modKey, ...keys].map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
    </KbdGroup>
  );
}

function TooltipLabel({ label, shortcut }: { label: string; shortcut?: Shortcut }) {
  return (
    <TooltipContent>
      {label}
      {shortcut && <ShortcutKeys keys={shortcut} />}
    </TooltipContent>
  );
}

/** A labelled block of ribbon controls ("Font", "Paragraph", …) with a divider after it. */
export function RibbonGroup({
  label,
  shrink,
  children,
}: {
  label: string;
  /** Lets the group narrow when the window is small (e.g. the style gallery). */
  shrink?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <fieldset
        aria-label={label}
        className={cn("flex flex-col gap-1", shrink ? "min-w-12 shrink" : "shrink-0")}
      >
        <div className="flex flex-1 flex-col justify-center gap-1">{children}</div>
        <span aria-hidden className="text-center text-xs text-muted-foreground">
          {label}
        </span>
      </fieldset>
      <Separator orientation="vertical" className="last:hidden" />
    </>
  );
}

export function RibbonRow({
  equal,
  children,
}: {
  /** Makes every control as wide as the widest one, for labelled buttons side by side. */
  equal?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("items-center gap-0.5", equal ? "grid auto-cols-fr grid-flow-col" : "flex")}>
      {children}
    </div>
  );
}

interface ToolbarToggleProps {
  label: string;
  icon: Icon;
  shortcut?: Shortcut;
  pressed: boolean;
  disabled?: boolean;
  onPressedChange: () => void;
}

/** An icon toggle for an on/off format such as bold, with a tooltip. */
export function ToolbarToggle({
  label,
  icon: IconComponent,
  shortcut,
  pressed,
  disabled,
  onPressedChange,
}: ToolbarToggleProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            size="sm"
            aria-label={label}
            pressed={pressed}
            disabled={disabled}
            onPressedChange={onPressedChange}
          />
        }
      >
        <IconComponent />
      </TooltipTrigger>
      <TooltipLabel label={label} shortcut={shortcut} />
    </Tooltip>
  );
}

interface ToolbarButtonProps {
  label: string;
  icon: Icon;
  shortcut?: Shortcut;
  disabled?: boolean;
  onClick: () => void;
}

/** An icon button for a one-off action such as undo, with a tooltip. */
export function ToolbarButton({
  label,
  icon: IconComponent,
  shortcut,
  disabled,
  onClick,
}: ToolbarButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        <IconComponent />
      </TooltipTrigger>
      <TooltipLabel label={label} shortcut={shortcut} />
    </Tooltip>
  );
}

interface LargeButtonProps {
  /** A `\n` splits a long label over two lines, which keeps the button compact. */
  label: string;
  icon: Icon;
  tooltip: string;
  shortcut?: Shortcut;
  pressed?: boolean;
  disabled?: boolean;
  /** Shows a spinner in place of the icon and disables the button while work runs. */
  pending?: boolean;
  onClick?: () => void;
}

/** A tall ribbon button with an icon above its label (Insert, Layout and View tabs). */
export function LargeButton({
  label,
  icon: IconComponent,
  tooltip,
  shortcut,
  pressed,
  disabled,
  pending,
  onClick,
}: LargeButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            aria-pressed={pressed}
            disabled={disabled || pending}
            onClick={onClick}
            className={cn(
              "h-auto min-w-16 flex-col gap-1 px-2 py-1.5 text-xs font-normal aria-pressed:bg-muted",
              // Two lines of label have to fit the same ribbon height.
              label.includes("\n") && "gap-0.5 py-0.5 leading-tight whitespace-pre-line",
            )}
          />
        }
      >
        {pending ? <Spinner className="size-5" /> : <IconComponent className="size-5" />}
        {label}
      </TooltipTrigger>
      <TooltipLabel label={tooltip} shortcut={shortcut} />
    </Tooltip>
  );
}

/** Classes for a tall ribbon button that opens a menu or popover. */
export const MENU_TRIGGER_CLASS =
  "h-auto min-w-16 flex-col gap-1 px-2 py-1.5 text-xs font-normal aria-expanded:bg-muted aria-pressed:bg-muted [&_svg]:size-5";

/** The inside of a tall menu button: icon with a chevron, above the label. */
export function MenuTriggerFace({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <>
      <span className="flex items-center gap-0.5">
        {icon}
        <IconChevronDown className="size-3 text-muted-foreground" />
      </span>
      {label}
    </>
  );
}
