import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";

import { useDateRangePickerContext } from "./context";

export type DateRangePickerClearProps = ComponentProps<typeof Button>;

/** Clears the selection; disabled while nothing is picked. */
export function DateRangePickerClear({
  children,
  onClick,
  disabled,
  ...props
}: DateRangePickerClearProps) {
  const ctx = useDateRangePickerContext("DateRangePickerClear");
  return (
    <Button
      variant="ghost"
      size="xs"
      {...props}
      aria-label={props["aria-label"] ?? ctx.t(ctx.single ? "singleClearLabel" : "clearLabel")}
      disabled={disabled || ctx.disabled || !ctx.value}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) ctx.clear();
      }}
    >
      {children === undefined ? ctx.t("clear") : children}
    </Button>
  );
}
