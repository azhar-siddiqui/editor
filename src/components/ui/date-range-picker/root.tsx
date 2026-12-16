import { Popover } from "@/components/ui/popover";

import { DateRangePickerCalendar } from "./calendar";
import { DateRangePickerContext } from "./context";
import type { DateRangePickerProps } from "./types";
import { useDateRangePickerController } from "./use-date-range-picker";

/**
 * Range state. Without children, renders the inline calendar; with children (a trigger and
 * content), it is the popover root.
 */
export function DateRangePicker({ children, className, ...props }: DateRangePickerProps) {
  const ctx = useDateRangePickerController(props);
  return (
    <DateRangePickerContext.Provider value={ctx}>
      {children === undefined ? (
        <DateRangePickerCalendar className={className} />
      ) : (
        <Popover open={ctx.open} onOpenChange={(open) => ctx.setOpen(open)}>
          {children}
        </Popover>
      )}
      {ctx.single && (
        <span role="status" className="sr-only">
          {ctx.announcement}
        </span>
      )}
    </DateRangePickerContext.Provider>
  );
}
