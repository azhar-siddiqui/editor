import type {
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table";

import { DENSITIES, type Density } from "./density-feature";
import type { ColumnFilterRule, FilterOperator, FilterVariant, JoinOperator } from "./types";

/*
 * What a table saves between launches: layout preferences and named views, never data or
 * selection. Bump PREFERENCES_VERSION when the shape changes incompatibly; older saves are then
 * dropped instead of half-applied. Column ids that no longer exist are removed on load.
 */
export const PREFERENCES_VERSION = 1;

/** The parts of table state a saved view restores. */
export interface ViewState {
  filters: ColumnFilterRule[];
  joinOperator: JoinOperator;
  globalFilter: string;
  sorting: SortingState;
  columnVisibility: VisibilityState;
  columnOrder: ColumnOrderState;
  columnPinning: ColumnPinningState;
  density: Density;
}

export interface SavedView {
  id: string;
  name: string;
  state: ViewState;
}

export interface TablePreferences {
  columnVisibility: VisibilityState;
  columnOrder: ColumnOrderState;
  columnSizing: ColumnSizingState;
  columnPinning: ColumnPinningState;
  density: Density;
  pageSize?: number;
  views: SavedView[];
  defaultViewId?: string;
}

export interface StoredPreferences extends TablePreferences {
  version: typeof PREFERENCES_VERSION;
}

export function serializePreferences(preferences: TablePreferences): StoredPreferences {
  return { version: PREFERENCES_VERSION, ...preferences };
}

// ---------------------------------------------------------------------------
// Parsing (defensive: the file may be old, hand-edited or from another build)
// ---------------------------------------------------------------------------

const VARIANTS = new Set<FilterVariant>([
  "text",
  "number",
  "range",
  "date",
  "dateRange",
  "boolean",
  "select",
  "multiSelect",
]);
const OPERATORS = new Set<FilterOperator>([
  "iLike",
  "notILike",
  "eq",
  "ne",
  "inArray",
  "notInArray",
  "isEmpty",
  "isNotEmpty",
  "lt",
  "lte",
  "gt",
  "gte",
  "isBetween",
  "isRelativeToToday",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringList(value: unknown, known: ReadonlySet<string>) {
  return Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string" && known.has(id))
    : [];
}

function recordOf<T>(value: unknown, known: ReadonlySet<string>, isValue: (v: unknown) => v is T) {
  const result: Record<string, T> = {};
  if (!isRecord(value)) return result;
  for (const [key, entry] of Object.entries(value)) {
    if (known.has(key) && isValue(entry)) result[key] = entry;
  }
  return result;
}

const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
const isPositiveNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

function parseDensity(value: unknown): Density {
  return DENSITIES.find((density) => density === value) ?? "default";
}

function parsePinning(value: unknown, known: ReadonlySet<string>): ColumnPinningState {
  const pinning = isRecord(value) ? value : {};
  return { left: stringList(pinning.left, known), right: stringList(pinning.right, known) };
}

function parseSorting(value: unknown, known: ReadonlySet<string>): SortingState {
  if (!Array.isArray(value)) return [];
  return value.flatMap((sort: unknown) =>
    isRecord(sort) && typeof sort.id === "string" && known.has(sort.id)
      ? [{ id: sort.id, desc: sort.desc === true }]
      : [],
  );
}

function parseFilters(value: unknown, known: ReadonlySet<string>): ColumnFilterRule[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((filter: unknown): ColumnFilterRule[] => {
    if (!isRecord(filter)) return [];
    const { id, filterId, variant, operator, value: filterValue } = filter;
    const validValue =
      typeof filterValue === "string" ||
      (Array.isArray(filterValue) && filterValue.every((v) => typeof v === "string"));
    if (
      typeof id !== "string" ||
      !known.has(id) ||
      typeof filterId !== "string" ||
      !VARIANTS.has(variant as FilterVariant) ||
      !OPERATORS.has(operator as FilterOperator) ||
      !validValue
    ) {
      return [];
    }
    return [
      {
        id,
        filterId,
        variant: variant as FilterVariant,
        operator: operator as FilterOperator,
        value: filterValue as string | string[],
      },
    ];
  });
}

export function parseViewState(value: unknown, columnIds: readonly string[]): ViewState {
  const known = new Set(columnIds);
  const state = isRecord(value) ? value : {};
  return {
    filters: parseFilters(state.filters, known),
    joinOperator: state.joinOperator === "or" ? "or" : "and",
    globalFilter: typeof state.globalFilter === "string" ? state.globalFilter : "",
    sorting: parseSorting(state.sorting, known),
    columnVisibility: recordOf(state.columnVisibility, known, isBoolean),
    columnOrder: stringList(state.columnOrder, known),
    columnPinning: parsePinning(state.columnPinning, known),
    density: parseDensity(state.density),
  };
}

/**
 * Reads saved preferences for a table whose current columns are `columnIds`. Returns `null` for
 * missing, malformed or other-version data, so the table falls back to its defaults.
 */
export function parsePreferences(
  raw: unknown,
  columnIds: readonly string[],
): TablePreferences | null {
  if (!isRecord(raw) || raw.version !== PREFERENCES_VERSION) return null;
  const known = new Set(columnIds);

  const views: SavedView[] = Array.isArray(raw.views)
    ? raw.views.flatMap((view: unknown) =>
        isRecord(view) && typeof view.id === "string" && typeof view.name === "string"
          ? [{ id: view.id, name: view.name, state: parseViewState(view.state, columnIds) }]
          : [],
      )
    : [];
  const defaultViewId =
    typeof raw.defaultViewId === "string" && views.some((view) => view.id === raw.defaultViewId)
      ? raw.defaultViewId
      : undefined;

  return {
    columnVisibility: recordOf(raw.columnVisibility, known, isBoolean),
    columnOrder: stringList(raw.columnOrder, known),
    columnSizing: recordOf(raw.columnSizing, known, isPositiveNumber),
    columnPinning: parsePinning(raw.columnPinning, known),
    density: parseDensity(raw.density),
    pageSize: isPositiveNumber(raw.pageSize) ? Math.round(raw.pageSize) : undefined,
    views,
    defaultViewId,
  };
}
