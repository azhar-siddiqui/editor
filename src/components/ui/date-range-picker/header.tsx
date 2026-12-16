import { IconChevronDown, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { useDateRangePickerContext } from "./context";
import { parse } from "./date-utils";

export type DateRangePickerHeaderProps = Omit<ComponentPropsWithoutRef<"div">, "children">;

/** Month and year buttons (to jump directly) and previous / next paging. */
export function DateRangePickerHeader({ className, ...props }: DateRangePickerHeaderProps) {
  const {
    monthTrigger,
    yearTrigger,
    view,
    choicesId,
    disabled,
    openChoices,
    monthNameFormat,
    month,
    yearPage,
    yearPageEnd,
    year,
    previousDisabled,
    nextDisabled,
    page,
    t,
  } = useDateRangePickerContext("DateRangePickerHeader");
  const previousLabel = t(
    view === "years" ? "previousYears" : view === "months" ? "previousYear" : "previousMonth",
  );
  const nextLabel = t(
    view === "years" ? "nextYears" : view === "months" ? "nextYear" : "nextMonth",
  );
  const hideNext = view === "years" && nextDisabled;
  return (
    <div {...props} className={cn("mb-2 flex items-center justify-between gap-1", className)}>
      <div className="flex min-w-0 items-center gap-0.5">
        <Button
          ref={monthTrigger}
          variant="ghost"
          size="sm"
          aria-label={t("chooseMonth")}
          aria-expanded={view === "months"}
          aria-controls={view === "months" ? choicesId : undefined}
          disabled={disabled}
          onClick={() => openChoices("months")}
          className={cn("text-sm font-medium", view === "years" && "hidden")}
        >
          {monthNameFormat.format(parse(month))}
          <IconChevronDown
            data-icon="inline-end"
            className={cn(
              "text-muted-foreground transition-transform",
              view === "months" && "rotate-180",
            )}
          />
        </Button>
        <Button
          ref={yearTrigger}
          variant="ghost"
          size="sm"
          aria-label={t("chooseYear")}
          aria-expanded={view === "years"}
          aria-controls={view === "years" ? choicesId : undefined}
          disabled={disabled}
          onClick={() => openChoices("years")}
          className="text-sm font-medium text-muted-foreground tabular-nums"
        >
          {view === "years" ? `${yearPage}–${yearPageEnd}` : year}
          <IconChevronDown
            data-icon="inline-end"
            className={cn("transition-transform", view === "years" && "rotate-180")}
          />
        </Button>
      </div>
      <div className="flex shrink-0 gap-0.5">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={previousLabel}
                disabled={previousDisabled}
                onClick={() => page(-1)}
              />
            }
          >
            <IconChevronLeft />
          </TooltipTrigger>
          <TooltipContent>{previousLabel}</TooltipContent>
        </Tooltip>
        {!hideNext && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={nextLabel}
                  disabled={nextDisabled}
                  onClick={() => page(1)}
                />
              }
            >
              <IconChevronRight />
            </TooltipTrigger>
            <TooltipContent>{nextLabel}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
