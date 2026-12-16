import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";

import { useDateRangePickerContext } from "./context";
import type { DateRange } from "./types";

export interface DateRangePickerPresetProps extends Omit<ComponentProps<typeof Button>, "value"> {
  /** Range selected when this preset is pressed. */
  value: DateRange;
  /** Accessible preset name and selection announcement. */
  label: string;
}

/** A quick-pick range button; pressed while its range is the selection. */
export function DateRangePickerPreset({
  value,
  label,
  children,
  disabled,
  onClick,
  ...props
}: DateRangePickerPresetProps) {
  const ctx = useDateRangePickerContext("DateRangePickerPreset");
  const selected = ctx.value?.from === value.from && (ctx.single || ctx.value?.to === value.to);
  return (
    <Button
      variant={selected ? "default" : "secondary"}
      size="xs"
      {...props}
      aria-label={label}
      aria-pressed={selected}
      disabled={disabled || !ctx.rangeAvailable(value)}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) ctx.selectPreset(value, label);
      }}
    >
      {children ?? label}
    </Button>
  );
}
