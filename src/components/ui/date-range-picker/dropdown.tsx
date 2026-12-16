import { cn } from "cn";

import { DateRangePickerCalendar } from "./calendar";
import { DateRangePickerContent } from "./content";
import { DateRangePicker } from "./root";
import { DateRangePickerTrigger } from "./trigger";
import type { DateRangePickerProps } from "./types";

export interface DateRangePickerDropdownProps extends Omit<DateRangePickerProps, "children"> {
  /** Trigger text while no range is picked. Default: "Select dates" */
  placeholder?: string;
  /** Classes merged onto the trigger button. */
  triggerClassName?: string;
  /** Classes merged onto the calendar. */
  calendarClassName?: string;
}

/** Convenience composition of the root, trigger, content and calendar. */
export function DateRangePickerDropdown({
  placeholder,
  triggerClassName,
  calendarClassName,
  autoFocus = true,
  showSummary = false,
  ...props
}: DateRangePickerDropdownProps) {
  return (
    // `autoFocus` here moves focus to the calendar's active day when the popover opens.
    // oxlint-disable-next-line jsx-a11y/no-autofocus
    <DateRangePicker {...props} autoFocus={autoFocus} showSummary={showSummary}>
      <DateRangePickerTrigger placeholder={placeholder} className={triggerClassName} />
      {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- focuses the active day on open */}
      <DateRangePickerContent autoFocus={autoFocus}>
        <DateRangePickerCalendar
          className={cn("w-full rounded-none border-0 bg-transparent", calendarClassName)}
        />
      </DateRangePickerContent>
    </DateRangePicker>
  );
}
