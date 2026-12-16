import {
  endOfMonth,
  format,
  isValid,
  parse,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
} from "date-fns";

import type { DateRange, DateRangePreset } from "@/components/ui/date-range-picker";

/**
 * Date filters store epoch-ms strings (local midnight); the date range picker works in
 * calendar days (`YYYY-MM-DD`). These convert between the two.
 */

const DAY_FORMAT = "yyyy-MM-dd";

/** `"1767225600000"` → `"2026-01-01"` (in local time), or undefined when empty or invalid. */
export function msToDay(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const ms = Number(value);
  return Number.isFinite(ms) ? format(ms, DAY_FORMAT) : undefined;
}

/** `"2026-01-01"` → local midnight as an epoch-ms string, or `""` when empty or invalid. */
export function dayToMs(day: string | undefined): string {
  if (!day) return "";
  const date = parse(day, DAY_FORMAT, new Date());
  return isValid(date) ? String(date.getTime()) : "";
}

/** The picker's range for stored `[from, to]` values. Only an end date can't be shown: null. */
export function toPickerRange(from: string | undefined, to?: string): DateRange | null {
  const start = msToDay(from);
  const end = msToDay(to);
  if (!start) return null;
  if (!end) return { from: start };
  return start <= end ? { from: start, to: end } : { from: end, to: start };
}

const day = (date: Date) => format(date, DAY_FORMAT);

/** Quick picks for a date range filter, relative to `today`. */
export function rangePresets(today = new Date()): DateRangePreset[] {
  const lastMonth = subMonths(today, 1);
  return [
    { label: "Today", value: { from: day(today), to: day(today) } },
    { label: "Last 7 days", value: { from: day(subDays(today, 6)), to: day(today) } },
    { label: "Last 30 days", value: { from: day(subDays(today, 29)), to: day(today) } },
    { label: "This month", value: { from: day(startOfMonth(today)), to: day(today) } },
    {
      label: "Last month",
      value: { from: day(startOfMonth(lastMonth)), to: day(endOfMonth(lastMonth)) },
    },
    { label: "This year", value: { from: day(startOfYear(today)), to: day(today) } },
  ];
}

/** Quick picks for a single-date filter. */
export function dayPresets(today = new Date()): DateRangePreset[] {
  return [
    { label: "Today", value: { from: day(today) } },
    { label: "Yesterday", value: { from: day(subDays(today, 1)) } },
  ];
}
