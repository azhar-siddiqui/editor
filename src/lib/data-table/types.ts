import type { ColumnSort, Row, RowData } from "@tanstack/react-table";
import type { ComponentType } from "react";

export type { Density } from "./density-feature";

export type FilterVariant =
  | "text"
  | "number"
  | "range"
  | "date"
  | "dateRange"
  | "boolean"
  | "select"
  | "multiSelect";

export type FilterOperator =
  | "iLike"
  | "notILike"
  | "eq"
  | "ne"
  | "inArray"
  | "notInArray"
  | "isEmpty"
  | "isNotEmpty"
  | "lt"
  | "lte"
  | "gt"
  | "gte"
  | "isBetween"
  | "isRelativeToToday";

export type JoinOperator = "and" | "or";

/** Status color for badges. Maps to the semantic tokens (`bg-success/10 text-success`, …). */
export type OptionTone = "neutral" | "success" | "warning" | "info" | "destructive";

export interface Option {
  label: string;
  value: string;
  count?: number;
  icon?: ComponentType<{ className?: string }>;
  tone?: OptionTone;
}

declare module "@tanstack/react-table" {
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Human name used in menus, filters and export. */
    label?: string;
    placeholder?: string;
    variant?: FilterVariant;
    /** For select / multiSelect. */
    options?: Option[];
    /** For range sliders. */
    range?: [number, number];
    /** Step for range sliders. Defaults to 1 (0.5 for spans of 30 or less). */
    step?: number;
    /** Shown after numbers, e.g. "hrs". */
    unit?: string;
    icon?: ComponentType<{ className?: string }>;
    /** Defaults to true. */
    exportable?: boolean;
    exportValue?: (row: TData, value: TValue) => string | number | null;
    align?: "left" | "center" | "right";
  }
}

export interface ExtendedColumnSort<TData> extends Omit<ColumnSort, "id"> {
  id: Extract<keyof TData, string>;
}

export interface ExtendedColumnFilter<TData> {
  id: Extract<keyof TData, string>;
  value: string | string[];
  variant: FilterVariant;
  operator: FilterOperator;
  /** Stable id for list rendering and drag and drop. */
  filterId: string;
}

/** A filter as stored in table state, where column ids are plain strings. */
export type ColumnFilterRule = ExtendedColumnFilter<Record<string, unknown>>;

/**
 * What a server-mode table asks for: one page of rows matching the filters and search, in sort
 * order. Sent as is to the backend (see src-tauri/src/data_table.rs).
 */
export interface DataTableQuery {
  /** 1-based. */
  page: number;
  perPage: number;
  sorting: { id: string; desc: boolean }[];
  filters: ColumnFilterRule[];
  joinOperator: JoinOperator;
  globalFilter: string;
  /** The user's offset from UTC in minutes (east positive), for calendar-day date filters. */
  utcOffsetMinutes: number;
}

export interface DataTablePage<TData> {
  rows: TData[];
  pageCount: number;
  /** Rows matching the filters and search, across all pages. */
  totalCount: number;
  /** Select and boolean columns: value → rows matching every filter except the column's own. */
  facets?: Record<string, Record<string, number>>;
  /** Number columns: `[min, max]` over rows matching every filter except the column's own. */
  ranges?: Record<string, [number, number]>;
}

/** Where a server-mode table gets its rows, e.g. `createTauriFetcher` or `createMemoryFetcher`. */
export interface DataTableFetcher<TData> {
  fetchPage: (query: DataTableQuery) => Promise<DataTablePage<TData>>;
  /** Ids of every matching row, for "select all matching rows". */
  fetchIds?: (query: DataTableQuery) => Promise<string[]>;
}

export type DataTableRowActionVariant = "view" | "update" | "duplicate" | "delete";

export interface DataTableRowAction<TData> {
  row: Row<TData>;
  variant: DataTableRowActionVariant;
}

/** Which filter UI a table shows. All three edit the same filter state. */
export type FilterStyle = "plain" | "advanced" | "command";

declare module "@tanstack/react-table" {
  interface TableMeta<TData extends RowData> {
    /** Set by `useDataTable`: the table's `id` (persistence key, export file name). */
    dataTableId?: string;
    /** Set by `useDataTable` in server mode (when it has a `fetcher`). */
    server?: DataTableServerMeta<TData>;
  }
}

/** Server-mode state that table components read from `table.options.meta.server`. */
export interface DataTableServerMeta<TData> {
  /** The last page that loaded (shown while the next one loads). */
  page: DataTablePage<TData> | null;
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  refetch: () => void;
  /** Ids of every matching row across pages; missing when the fetcher can't list them. */
  fetchIds?: () => Promise<string[]>;
  /** Every matching row in sort order, e.g. for export. */
  fetchAllRows: () => Promise<TData[]>;
}
