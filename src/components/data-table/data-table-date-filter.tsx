import type { Column, Table } from "@tanstack/react-table";
import { IconCalendar } from "@tabler/icons-react";
import { format } from "date-fns";

import {
  DateRangePicker,
  DateRangePickerCalendar,
  DateRangePickerContent,
  DateRangePickerTrigger,
} from "@/components/ui/date-range-picker";
import { Separator } from "@/components/ui/separator";
import { dayPresets, dayToMs, rangePresets, toPickerRange } from "@/lib/data-table/date-values";
import { getColumnFilter, setColumnFilter } from "@/lib/data-table/filter-feature";
import { getColumnLabel } from "@/lib/data-table/values";

interface DataTableDateFilterProps<TData> {
  table: Table<TData>;
  column: Column<TData>;
  /** Defaults to true for `dateRange` columns. */
  multiple?: boolean;
}

function parseDate(value: string | undefined) {
  if (!value) return undefined;
  const ms = Number(value);
  return Number.isFinite(ms) ? new Date(ms) : undefined;
}

/** A single day (`date`) or a range (`dateRange`), stored as epoch-ms filter values. */
export function DataTableDateFilter<TData>({
  table,
  column,
  multiple: multipleProp,
}: DataTableDateFilterProps<TData>) {
  const variant = column.columnDef.meta?.variant ?? "dateRange";
  const multiple = multipleProp ?? variant === "dateRange";
  const title = getColumnLabel(column);

  const filter = getColumnFilter(table, column.id);
  const values = Array.isArray(filter?.value) ? filter.value : [filter?.value ?? ""];
  const ownsFilter = filter?.operator === (multiple ? "isBetween" : "eq");
  const from = ownsFilter ? parseDate(values[0]) : undefined;
  const to = ownsFilter && multiple ? parseDate(values[1]) : undefined;

  const onValueChange = (range: { from: string; to?: string } | null) => {
    if (!range) setColumnFilter(table, column.id, null);
    else if (multiple) {
      setColumnFilter(table, column.id, {
        operator: "isBetween",
        variant,
        value: [dayToMs(range.from), dayToMs(range.to)],
      });
    } else {
      setColumnFilter(table, column.id, { operator: "eq", variant, value: dayToMs(range.from) });
    }
  };

  let summary: string | undefined;
  if (from && to) summary = `${format(from, "MMM d")} – ${format(to, "MMM d, yyyy")}`;
  else if (from) summary = multiple ? `From ${format(from, "PP")}` : format(from, "PP");
  else if (to) summary = `Until ${format(to, "PP")}`;

  return (
    <DateRangePicker
      mode={multiple ? "range" : "single"}
      label={`Filter ${title}`}
      value={ownsFilter ? toPickerRange(values[0], multiple ? values[1] : undefined) : null}
      onValueChange={onValueChange}
      presets={multiple ? rangePresets() : dayPresets()}
      showSummary={false}
      // Moves focus to the active day when the popover opens.
      // oxlint-disable-next-line jsx-a11y/no-autofocus
      autoFocus
    >
      <DateRangePickerTrigger
        size="sm"
        className="border-dashed font-medium"
        aria-label={summary ? `${title}: ${summary}` : title}
      >
        <IconCalendar data-icon="inline-start" />
        {title}
        {summary && (
          <>
            <Separator orientation="vertical" className="mx-0.5 data-vertical:h-4" />
            <span className="font-normal tabular-nums">{summary}</span>
          </>
        )}
      </DateRangePickerTrigger>
      <DateRangePickerContent aria-label={`Filter ${title}`}>
        <DateRangePickerCalendar className="w-full rounded-none border-0 bg-transparent" />
      </DateRangePickerContent>
    </DateRangePicker>
  );
}
