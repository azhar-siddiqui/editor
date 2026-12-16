import { addDays, endOfDay, isSameDay, isValid, startOfDay } from "date-fns";

import { isValuelessOperator } from "./filter-operators";
import type { ColumnFilterRule, JoinOperator } from "./types";
import { toDate, toText } from "./values";

/*
 * Client-side implementation of every filter operator. The server-side SQL builder mirrors these
 * rules so client and server mode return the same rows:
 *
 * - Text matching is case-insensitive.
 * - Dates compare by calendar day; filter values are epoch milliseconds as strings.
 * - `isBetween` is inclusive and either bound may be left empty.
 * - `isRelativeToToday` takes `[fromDays, toDays]` offsets from today, e.g. `["-7", "0"]`.
 * - Negative operators (`ne`, `notILike`, `notInArray`) match empty cells; comparisons don't.
 * - A filter still missing its value is ignored rather than matching nothing.
 */

function isEmptyValue(value: unknown) {
  if (value === null || value === undefined || value === "") return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "number") return Number.isNaN(value);
  if (value instanceof Date) return !isValid(value);
  return false;
}

function values(filter: ColumnFilterRule): string[] {
  return Array.isArray(filter.value) ? filter.value : [filter.value];
}

/** True when the filter has what it needs to run (valueless operators always do). */
export function isFilterActive(filter: ColumnFilterRule) {
  if (isValuelessOperator(filter.operator)) return true;
  return values(filter).some((value) => value.trim() !== "");
}

function toNumber(value: string | undefined) {
  if (value === undefined || value.trim() === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function toFilterDate(value: string | undefined) {
  const ms = toNumber(value);
  return ms === undefined ? undefined : new Date(ms);
}

function cellText(cell: unknown) {
  return (Array.isArray(cell) ? cell.map(toText).join(", ") : toText(cell)).toLowerCase();
}

function cellNumber(cell: unknown) {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : undefined;
  if (typeof cell === "string") return toNumber(cell);
  return undefined;
}

function cellBoolean(cell: unknown) {
  return cell === true || cell === "true" || cell === 1;
}

function inRange(value: number, from: number | undefined, to: number | undefined) {
  return (from === undefined || value >= from) && (to === undefined || value <= to);
}

function matchText(cell: unknown, filter: ColumnFilterRule) {
  const needle = (values(filter)[0] ?? "").toLowerCase();
  const text = cellText(cell);
  switch (filter.operator) {
    case "iLike":
      return text.includes(needle);
    case "notILike":
      return !text.includes(needle);
    case "eq":
      return text === needle;
    case "ne":
      return text !== needle;
    // Not offered for this variant (see filter-operators.ts).
    case "gt":
    case "gte":
    case "inArray":
    case "isBetween":
    case "isEmpty":
    case "isNotEmpty":
    case "isRelativeToToday":
    case "lt":
    case "lte":
    case "notInArray":
      return true;
  }
}

function matchNumber(cell: unknown, filter: ColumnFilterRule) {
  const number = cellNumber(cell);
  const [first, second] = values(filter);
  const target = toNumber(first);
  if (filter.operator === "ne") return number === undefined || number !== target;
  if (number === undefined) return false;
  switch (filter.operator) {
    case "eq":
      return number === target;
    case "lt":
      return target !== undefined && number < target;
    case "lte":
      return target !== undefined && number <= target;
    case "gt":
      return target !== undefined && number > target;
    case "gte":
      return target !== undefined && number >= target;
    case "isBetween":
      return inRange(number, target, toNumber(second));
    // Not offered for this variant (see filter-operators.ts).
    case "iLike":
    case "inArray":
    case "isEmpty":
    case "isNotEmpty":
    case "isRelativeToToday":
    case "notILike":
    case "notInArray":
      return true;
  }
}

function matchDate(cell: unknown, filter: ColumnFilterRule, today: Date) {
  const raw = toDate(cell);
  const date = raw && isValid(raw) ? raw : undefined;
  const [first, second] = values(filter);
  const target = toFilterDate(first);
  if (filter.operator === "ne") return !date || !target || !isSameDay(date, target);
  if (!date) return false;
  const time = date.getTime();
  switch (filter.operator) {
    case "eq":
      return target !== undefined && isSameDay(date, target);
    case "lt":
      return target !== undefined && time < startOfDay(target).getTime();
    case "lte":
      return target !== undefined && time <= endOfDay(target).getTime();
    case "gt":
      return target !== undefined && time > endOfDay(target).getTime();
    case "gte":
      return target !== undefined && time >= startOfDay(target).getTime();
    case "isBetween": {
      const end = toFilterDate(second);
      return inRange(time, target && startOfDay(target).getTime(), end && endOfDay(end).getTime());
    }
    case "isRelativeToToday": {
      const fromDays = toNumber(first);
      const toDays = toNumber(second);
      return inRange(
        time,
        fromDays === undefined ? undefined : startOfDay(addDays(today, fromDays)).getTime(),
        toDays === undefined ? undefined : endOfDay(addDays(today, toDays)).getTime(),
      );
    }
    // Not offered for this variant (see filter-operators.ts).
    case "iLike":
    case "inArray":
    case "isEmpty":
    case "isNotEmpty":
    case "notILike":
    case "notInArray":
      return true;
  }
}

function matchSelect(cell: unknown, filter: ColumnFilterRule) {
  const wanted = new Set(values(filter));
  const cellValues = (Array.isArray(cell) ? cell : [cell])
    .filter((value) => !isEmptyValue(value))
    .map(toText);
  const hasAny = cellValues.some((value) => wanted.has(value));
  switch (filter.operator) {
    case "inArray":
      return hasAny;
    case "notInArray":
      return !hasAny;
    // A single select can also be matched one value at a time.
    case "eq":
      return hasAny;
    case "ne":
      return !hasAny;
    // Not offered for this variant (see filter-operators.ts).
    case "gt":
    case "gte":
    case "iLike":
    case "isBetween":
    case "isEmpty":
    case "isNotEmpty":
    case "isRelativeToToday":
    case "lt":
    case "lte":
    case "notILike":
      return true;
  }
}

function matchBoolean(cell: unknown, filter: ColumnFilterRule) {
  const target = values(filter)[0] === "true";
  const matches = cellBoolean(cell) === target;
  return filter.operator === "ne" ? !matches : matches;
}

/** Whether one cell value passes one filter. Inactive filters pass everything. */
export function matchesFilter(cell: unknown, filter: ColumnFilterRule, today = new Date()) {
  if (filter.operator === "isEmpty") return isEmptyValue(cell);
  if (filter.operator === "isNotEmpty") return !isEmptyValue(cell);
  if (!isFilterActive(filter)) return true;

  switch (filter.variant) {
    case "text":
      return matchText(cell, filter);
    case "number":
    case "range":
      return matchNumber(cell, filter);
    case "date":
    case "dateRange":
      return matchDate(cell, filter, today);
    case "select":
    case "multiSelect":
      return matchSelect(cell, filter);
    case "boolean":
      return matchBoolean(cell, filter);
  }
}

/**
 * Whether a row passes a list of filters joined with `and` / `or`. Inactive filters are skipped,
 * so a half-built "or" filter doesn't let every row through.
 */
export function matchesFilters(
  getValue: (columnId: string) => unknown,
  filters: readonly ColumnFilterRule[],
  joinOperator: JoinOperator,
  today = new Date(),
) {
  const active = filters.filter(isFilterActive);
  if (active.length === 0) return true;
  const test = (filter: ColumnFilterRule) => matchesFilter(getValue(filter.id), filter, today);
  return joinOperator === "or" ? active.some(test) : active.every(test);
}

/** Case-insensitive "contains" across the given columns, for the toolbar search. */
export function matchesSearch(
  getValue: (columnId: string) => unknown,
  columnIds: readonly string[],
  search: string,
) {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return columnIds.some((id) => cellText(getValue(id)).includes(needle));
}
