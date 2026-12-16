import { IconArrowRight } from "@tabler/icons-react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "cn";

import { useDateRangePickerContext } from "./context";
import { parse } from "./date-utils";

export type DateRangePickerSummaryProps = Omit<ComponentPropsWithoutRef<"div">, "children">;

/** Start and end date (or the single date) above the calendar. */
export function DateRangePickerSummary({ className, ...props }: DateRangePickerSummaryProps) {
  const { value, shortFormat, single, t } = useDateRangePickerContext("DateRangePickerSummary");
  return (
    <div
      {...props}
      className={cn(
        "mb-2.5 grid items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2",
        !single && "grid-cols-[1fr_auto_1fr]",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="mb-1 text-xs font-medium text-muted-foreground">
          {t(single ? "singleSummaryLabel" : "startDate")}
        </p>
        <p className={cn("text-sm font-medium tabular-nums", !value && "text-muted-foreground")}>
          {value ? shortFormat.format(parse(value.from)) : t("selectDate")}
        </p>
      </div>
      {!single && (
        <>
          <IconArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="mb-1 text-xs font-medium text-muted-foreground">{t("endDate")}</p>
            <p
              className={cn(
                "text-sm font-medium tabular-nums",
                !value?.to && "text-muted-foreground",
              )}
            >
              {value?.to ? shortFormat.format(parse(value.to)) : t("selectDate")}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
