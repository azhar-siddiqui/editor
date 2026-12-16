import type { ComponentProps } from "react";
import { cn } from "cn";

import { PopoverContent } from "@/components/ui/popover";

import { useDateRangePickerContext } from "./context";

export interface DateRangePickerContentProps extends ComponentProps<typeof PopoverContent> {
  /** Move focus to the active calendar date when opened. Default true. */
  autoFocus?: boolean;
}

/** The roving-tabindex day of the visible grid (an exiting month's grid is inert). */
function calendarDate(content: HTMLElement | null) {
  const grid = Array.from(content?.querySelectorAll<HTMLElement>('[role="grid"]') ?? []).find(
    (element) => !element.closest("[inert]"),
  );
  return grid?.querySelector<HTMLElement>('button[tabindex="0"]') ?? grid ?? true;
}

/** The popover surface around a `DateRangePickerCalendar`. */
export function DateRangePickerContent({
  className,
  autoFocus = true,
  initialFocus,
  ...props
}: DateRangePickerContentProps) {
  const ctx = useDateRangePickerContext("DateRangePickerContent");
  return (
    <PopoverContent
      align="start"
      {...props}
      ref={ctx.content}
      initialFocus={autoFocus ? () => calendarDate(ctx.content.current) : initialFocus}
      className={cn("w-80 max-w-[calc(100vw-1.5rem)] p-0", className)}
    />
  );
}
