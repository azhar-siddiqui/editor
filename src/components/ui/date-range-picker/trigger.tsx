import { IconCalendar, IconChevronDown } from "@tabler/icons-react";
import type { ComponentProps } from "react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { PopoverTrigger } from "@/components/ui/popover";

import { useDateRangePickerContext } from "./context";
import { parse } from "./date-utils";
import { dateFormats } from "./formats";

export interface DateRangePickerTriggerProps extends ComponentProps<typeof Button> {
  /** Shown while no range is picked. Default: "Select dates" */
  placeholder?: string;
}

/** An outline button that opens the calendar and shows the picked range. */
export function DateRangePickerTrigger({
  children,
  placeholder: placeholderProp,
  className,
  disabled,
  ...props
}: DateRangePickerTriggerProps) {
  const ctx = useDateRangePickerContext("DateRangePickerTrigger");
  const placeholder = placeholderProp ?? ctx.t(ctx.single ? "singlePlaceholder" : "placeholder");
  const format = dateFormats(ctx.locale).shortNoYear;
  const sameYear = ctx.value?.to && ctx.value.from.slice(0, 4) === ctx.value.to.slice(0, 4);
  let summary = placeholder;
  if (ctx.value) {
    const from = parse(ctx.value.from);
    if (ctx.single) summary = ctx.shortFormat.format(from);
    else {
      const to = ctx.value.to ? ctx.shortFormat.format(parse(ctx.value.to)) : ctx.t("selectEnd");
      summary = `${(sameYear ? format : ctx.shortFormat).format(from)} – ${to}`;
    }
  }
  return (
    <PopoverTrigger
      ref={ctx.trigger}
      disabled={disabled || ctx.disabled}
      aria-label={props["aria-label"] ?? ctx.t("triggerLabel", { label: ctx.label, summary })}
      render={
        <Button
          variant="outline"
          {...props}
          className={cn("max-w-full justify-start font-normal", className)}
        />
      }
    >
      {children ?? (
        <>
          <IconCalendar data-icon="inline-start" className="text-muted-foreground" />
          <span
            className={cn("min-w-0 truncate tabular-nums", !ctx.value && "text-muted-foreground")}
          >
            {summary}
          </span>
          <IconChevronDown
            data-icon="inline-end"
            className={cn("text-muted-foreground transition-transform", ctx.open && "rotate-180")}
          />
        </>
      )}
    </PopoverTrigger>
  );
}
