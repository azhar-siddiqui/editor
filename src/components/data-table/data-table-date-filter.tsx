import type { Column, Table } from "@tanstack/react-table";
import { IconCalendar } from "@tabler/icons-react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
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

const toValue = (date: Date | undefined) => (date ? String(date.getTime()) : "");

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

  const clear = () => setColumnFilter(table, column.id, null);

  let summary: string | undefined;
  if (from && to) summary = `${format(from, "MMM d")} – ${format(to, "MMM d, yyyy")}`;
  else if (from) summary = multiple ? `From ${format(from, "PP")}` : format(from, "PP");
  else if (to) summary = `Until ${format(to, "PP")}`;

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" className="border-dashed" />}>
        <IconCalendar data-icon="inline-start" />
        {title}
        {summary && (
          <>
            <Separator orientation="vertical" className="mx-0.5 data-vertical:h-4" />
            <span className="font-normal tabular-nums">{summary}</span>
          </>
        )}
      </PopoverTrigger>
      <PopoverContent aria-label={`Filter ${title}`} className="w-auto p-0" align="start">
        {multiple ? (
          <Calendar
            mode="range"
            numberOfMonths={2}
            defaultMonth={from}
            selected={{ from, to }}
            onSelect={(range: DateRange | undefined) =>
              range?.from || range?.to
                ? setColumnFilter(table, column.id, {
                    operator: "isBetween",
                    variant,
                    value: [toValue(range.from), toValue(range.to)],
                  })
                : clear()
            }
          />
        ) : (
          <Calendar
            mode="single"
            defaultMonth={from}
            selected={from}
            onSelect={(date: Date | undefined) =>
              date
                ? setColumnFilter(table, column.id, {
                    operator: "eq",
                    variant,
                    value: toValue(date),
                  })
                : clear()
            }
          />
        )}
        {summary && (
          <div className="border-t p-2">
            <Button variant="ghost" size="sm" className="w-full" onClick={clear}>
              Clear filter
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
