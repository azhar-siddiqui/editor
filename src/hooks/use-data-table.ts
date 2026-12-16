import {
  functionalUpdate,
  getCoreRowModel,
  getExpandedRowModel,
  getFacetedMinMaxValues,
  getFacetedUniqueValues,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type InitialTableState,
  type Row,
  type RowSelectionState,
  type Table,
  type TableFeature,
  type TableOptions,
  type Updater,
} from "@tanstack/react-table";
import { useEffect, useState } from "react";

import { DensityFeature } from "@/lib/data-table/density-feature";
import {
  FilterFeature,
  getDataTableFacetedRowModel,
  getDataTableFilteredRowModel,
} from "@/lib/data-table/filter-feature";
import { isFilterActive } from "@/lib/data-table/filter-fns";
import { useDataTableStore, type SessionTableState } from "@/lib/data-table/store";
import type {
  DataTableFetcher,
  DataTablePage,
  DataTableQuery,
  DataTableServerMeta,
} from "@/lib/data-table/types";
import { useServerRows } from "./use-server-rows";
import { useTablePersistence } from "./use-table-persistence";

export const DEFAULT_PAGE_SIZE = 20;

/** Columns with these ids are pinned automatically unless `initialState.columnPinning` says otherwise. */
const PINNED_LEFT_IDS = ["select"];
const PINNED_RIGHT_IDS = ["actions"];

const FEATURES: TableFeature[] = [DensityFeature, FilterFeature];
const EMPTY: never[] = [];

interface BaseOptions<TData> extends Pick<
  Partial<TableOptions<TData>>,
  "getSubRows" | "getRowCanExpand" | "enableMultiSort" | "enableColumnResizing" | "meta"
> {
  /** Unique per table. Keys the session state, saved preferences and the export file name. */
  id: string;
  columns: ColumnDef<TData>[];
  initialState?: InitialTableState;
  enableRowSelection?: boolean | ((row: Row<TData>) => boolean);
  /**
   * Save layout (column visibility, order, sizes, pinning, density, page size) and saved views
   * between launches. Defaults to true. Data, filters and selection are never saved.
   */
  persist?: boolean;
}

interface ClientOptions<TData> extends BaseOptions<TData> {
  /** All rows. Sorting, filtering and pagination run in memory. */
  data: TData[];
  fetcher?: never;
  getRowId?: (row: TData, index: number) => string;
}

interface ServerOptions<TData> extends BaseOptions<TData> {
  /**
   * Loads one page at a time (server mode): filters, search, sorting and pagination run in the
   * backend. Must be stable, e.g. from `useMemo`.
   */
  fetcher: DataTableFetcher<TData>;
  data?: never;
  /** Required: selection is kept by id across pages. */
  getRowId: (row: TData, index: number) => string;
}

export type UseDataTableOptions<TData> = ClientOptions<TData> | ServerOptions<TData>;

/** Changing these shows different rows, so a server-mode table goes back to page 1. */
const QUERY_KEYS = new Set<keyof SessionTableState>([
  "filters",
  "joinOperator",
  "globalFilter",
  "sorting",
]);

/** Leaf column ids straight from the definitions (before the table exists). */
function getColumnIds<TData>(columns: ColumnDef<TData>[]): string[] {
  return columns.flatMap((column) => {
    if ("columns" in column && column.columns) return getColumnIds(column.columns);
    if (column.id) return [column.id];
    return "accessorKey" in column ? [String(column.accessorKey)] : [];
  });
}

/** The backend query for the table's state. Only active filters, without per-session ids. */
export function toDataTableQuery(state: SessionTableState): DataTableQuery {
  return {
    page: state.pagination.pageIndex + 1,
    perPage: state.pagination.pageSize,
    sorting: state.sorting.map(({ id, desc }) => ({ id, desc })),
    filters: state.filters
      .filter(isFilterActive)
      .map(({ id, variant, operator, value }) => ({ id, variant, operator, value, filterId: "" })),
    joinOperator: state.joinOperator,
    globalFilter: typeof state.globalFilter === "string" ? state.globalFilter.trim() : "",
    utcOffsetMinutes: -new Date().getTimezoneOffset(),
  };
}

// Server facets, as the Maps TanStack's faceting API returns (one per page and column).
const facetMaps = new WeakMap<DataTablePage<unknown>, Map<string, Map<unknown, number>>>();

function serverFacets<TData>(table: Table<TData>, columnId: string) {
  return () => {
    const page = table.options.meta?.server?.page as DataTablePage<unknown> | null | undefined;
    if (!page) return new Map<unknown, number>();
    let byColumn = facetMaps.get(page);
    if (!byColumn) {
      byColumn = new Map();
      facetMaps.set(page, byColumn);
    }
    let map = byColumn.get(columnId);
    if (!map) {
      map = new Map(Object.entries(page.facets?.[columnId] ?? {}));
      byColumn.set(columnId, map);
    }
    return map;
  };
}

function serverRange<TData>(table: Table<TData>, columnId: string) {
  return () => table.options.meta?.server?.page?.ranges?.[columnId];
}

function buildDefaults<TData>(
  columns: ColumnDef<TData>[],
  initial: InitialTableState = {},
): SessionTableState {
  const ids = new Set(columns.map((column) => column.id));
  return {
    sorting: initial.sorting ?? [],
    filters: initial.filters ?? [],
    joinOperator: initial.joinOperator ?? "and",
    globalFilter: initial.globalFilter ?? "",
    pagination: {
      pageIndex: initial.pagination?.pageIndex ?? 0,
      pageSize: initial.pagination?.pageSize ?? DEFAULT_PAGE_SIZE,
    },
    columnVisibility: initial.columnVisibility ?? {},
    columnOrder: initial.columnOrder ?? [],
    columnSizing: initial.columnSizing ?? {},
    columnPinning: {
      left: initial.columnPinning?.left ?? PINNED_LEFT_IDS.filter((id) => ids.has(id)),
      right: initial.columnPinning?.right ?? PINNED_RIGHT_IDS.filter((id) => ids.has(id)),
    },
    expanded: initial.expanded ?? {},
    density: initial.density ?? "default",
  };
}

/**
 * Builds a TanStack table with the app's defaults: multi-sort, faceted counts, pinning,
 * density, state that survives navigating away and back (keyed by `id`), and saved layout
 * and views between launches (`persist`).
 *
 * Client mode takes `data` (every row). Server mode takes a `fetcher` and loads one page at a
 * time; the table then reads loading, errors and facet counts from `meta.server`.
 */
export function useDataTable<TData>({
  id,
  columns,
  data,
  fetcher,
  getRowId,
  initialState,
  enableRowSelection = true,
  persist = true,
  ...options
}: UseDataTableOptions<TData>) {
  const isServer = fetcher !== undefined;
  // Defaults are read once, like TanStack's own `initialState`.
  const [defaults] = useState(() => buildDefaults(columns, initialState));
  const saved = useDataTableStore((store) => store.tables[id]);
  const setTableState = useDataTableStore((store) => store.setTableState);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const state: SessionTableState = { ...defaults, ...saved };

  const updater =
    <K extends keyof SessionTableState>(key: K) =>
    (next: Updater<SessionTableState[K]>) => {
      // Read the latest value, not the render's, so two updates in one tick both land.
      const latest = { ...defaults, ...useDataTableStore.getState().tables[id] };
      const value = functionalUpdate(next, latest[key]);
      setTableState(id, key, value);
      // Client mode resets the page itself (TanStack's autoResetPageIndex).
      if (isServer && QUERY_KEYS.has(key) && value !== latest[key]) {
        setTableState(id, "pagination", { ...latest.pagination, pageIndex: 0 });
      }
    };

  /** False until saved preferences have loaded (first open of the table in a session). */
  const isReady = useTablePersistence(id, getColumnIds(columns), defaults, persist);
  const query = toDataTableQuery(state);
  const server = useServerRows(fetcher, query, isReady);

  // After deletes, the current page can end up past the last one.
  const pageCount = server.page?.pageCount ?? 0;
  const pageIndex = state.pagination.pageIndex;
  useEffect(() => {
    if (isServer && pageCount > 0 && pageIndex >= pageCount) {
      setTableState(id, "pagination", { ...state.pagination, pageIndex: pageCount - 1 });
    }
  }, [id, isServer, pageCount, pageIndex, setTableState, state.pagination]);

  const serverMeta: DataTableServerMeta<TData> | undefined = fetcher && {
    page: server.page,
    isLoading: server.isLoading,
    isFetching: server.isFetching,
    error: server.error,
    refetch: server.refetch,
    fetchIds: fetcher.fetchIds && (() => fetcher.fetchIds?.(query) ?? Promise.resolve([])),
    fetchAllRows: async () => {
      const total = server.page?.totalCount ?? 0;
      if (total === 0) return [];
      const all = await fetcher.fetchPage({ ...query, page: 1, perPage: total });
      return all.rows;
    },
  };

  // TanStack Table v8 returns a mutable instance, which React Compiler can't memoize. The app
  // doesn't run the compiler, and table components re-render from the state they read.
  // oxlint-disable-next-line react/incompatible-library
  const table = useReactTable<TData>({
    ...options,
    meta: { ...options.meta, dataTableId: id, server: serverMeta },
    _features: FEATURES,
    data: data ?? server.page?.rows ?? EMPTY,
    columns,
    getRowId,
    // Reset buttons (`table.resetSorting()`, …) go back to these defaults.
    initialState: defaults,
    state: { ...state, rowSelection },
    onSortingChange: updater("sorting"),
    onFiltersChange: updater("filters"),
    onJoinOperatorChange: updater("joinOperator"),
    onGlobalFilterChange: updater("globalFilter"),
    onPaginationChange: updater("pagination"),
    onColumnVisibilityChange: updater("columnVisibility"),
    onColumnOrderChange: updater("columnOrder"),
    onColumnSizingChange: updater("columnSizing"),
    onColumnPinningChange: updater("columnPinning"),
    onExpandedChange: updater("expanded"),
    onDensityChange: updater("density"),
    onRowSelectionChange: setRowSelection,
    enableRowSelection,
    enableMultiSort: options.enableMultiSort ?? true,
    columnResizeMode: "onChange",
    getCoreRowModel: getCoreRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    ...(isServer
      ? {
          // The backend filters, sorts and pages; counts and ranges come with each page.
          manualFiltering: true,
          manualSorting: true,
          manualPagination: true,
          rowCount: server.page?.totalCount ?? 0,
          getFacetedUniqueValues: serverFacets,
          getFacetedMinMaxValues: serverRange,
        }
      : {
          getFilteredRowModel: getDataTableFilteredRowModel(),
          getSortedRowModel: getSortedRowModel(),
          getPaginationRowModel: getPaginationRowModel(),
          getFacetedRowModel: getDataTableFacetedRowModel(),
          getFacetedUniqueValues: getFacetedUniqueValues(),
          getFacetedMinMaxValues: getFacetedMinMaxValues(),
        }),
  });

  return {
    table,
    isReady,
    /** Server mode: nothing to show yet. */
    isLoading: server.isLoading,
    /** Server mode: a newer page is loading (the previous one stays on screen). */
    isFetching: server.isFetching,
    error: server.error,
    refetch: server.refetch,
  };
}
