import { matchesFilters, matchesSearch } from "./filter-fns";
import type { DataTableFetcher, DataTablePage, DataTableQuery } from "./types";
import { toText } from "./values";

export interface MemoryFetcherOptions<TData> {
  /** The full data set, read on every request (so edits show up on the next fetch). */
  getRows: () => readonly TData[];
  getRowId: (row: TData) => string;
  /** A column's value for a row. Defaults to `row[columnId]`. */
  getValue?: (row: TData, columnId: string) => unknown;
  /** Columns the toolbar search looks in. */
  searchColumns: readonly string[];
  /** Select / boolean columns to count values for. */
  facetColumns?: readonly string[];
  /** Number columns to report `[min, max]` for. */
  rangeColumns?: readonly string[];
  /** Pretend network / disk latency. */
  latencyMs?: number;
}

function defaultValue<TData>(row: TData, columnId: string) {
  return (row as Record<string, unknown>)[columnId];
}

function sortKey(value: unknown): number | string | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  if (typeof value === "number") return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "boolean") return value ? 1 : 0;
  return toText(value).toLowerCase();
}

function compare(a: unknown, b: unknown) {
  const left = sortKey(a);
  const right = sortKey(b);
  // Empty values first when ascending, like SQLite's NULLs.
  if (left === undefined || right === undefined) {
    return left === right ? 0 : left === undefined ? -1 : 1;
  }
  if (left < right) return -1;
  return left > right ? 1 : 0;
}

/**
 * A fetcher over an in-memory array with the same query semantics as the Rust backend:
 * filters and search through `filter-fns`, stable multi-column sort, facet counts and ranges that
 * leave out each column's own filters. Use it in the browser, in tests, or for small local data.
 */
export function createMemoryFetcher<TData>({
  getRows,
  getRowId,
  getValue = defaultValue,
  searchColumns,
  facetColumns = [],
  rangeColumns = [],
  latencyMs = 0,
}: MemoryFetcherOptions<TData>): DataTableFetcher<TData> {
  const matching = (query: DataTableQuery, exceptColumn?: string) => {
    const today = new Date();
    const filters = exceptColumn
      ? query.filters.filter((filter) => filter.id !== exceptColumn)
      : query.filters;
    return getRows().filter((row) => {
      const value = (columnId: string) => getValue(row, columnId);
      return (
        matchesFilters(value, filters, query.joinOperator, today) &&
        matchesSearch(value, searchColumns, query.globalFilter)
      );
    });
  };

  const sorted = (query: DataTableQuery) => {
    const rows = matching(query).map((row, index) => ({ row, index }));
    rows.sort((a, b) => {
      for (const sort of query.sorting) {
        const order = compare(getValue(a.row, sort.id), getValue(b.row, sort.id));
        if (order !== 0) return sort.desc ? -order : order;
      }
      return a.index - b.index;
    });
    return rows.map(({ row }) => row);
  };

  const wait = () =>
    latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve();

  return {
    async fetchPage(query): Promise<DataTablePage<TData>> {
      await wait();
      const rows = sorted(query);
      const perPage = Math.max(1, query.perPage);
      const start = (Math.max(1, query.page) - 1) * perPage;

      const facets: Record<string, Record<string, number>> = {};
      for (const columnId of facetColumns) {
        const counts: Record<string, number> = {};
        for (const row of matching(query, columnId)) {
          const value = getValue(row, columnId);
          for (const item of Array.isArray(value) ? value : [value]) {
            if (item === null || item === undefined || item === "") continue;
            const key = toText(item);
            counts[key] = (counts[key] ?? 0) + 1;
          }
        }
        facets[columnId] = counts;
      }

      const ranges: Record<string, [number, number]> = {};
      for (const columnId of rangeColumns) {
        let min = Number.POSITIVE_INFINITY;
        let max = Number.NEGATIVE_INFINITY;
        for (const row of matching(query, columnId)) {
          const value = getValue(row, columnId);
          if (typeof value !== "number" || !Number.isFinite(value)) continue;
          min = Math.min(min, value);
          max = Math.max(max, value);
        }
        if (min <= max) ranges[columnId] = [min, max];
      }

      return {
        rows: rows.slice(start, start + perPage),
        totalCount: rows.length,
        pageCount: Math.ceil(rows.length / perPage),
        facets,
        ranges,
      };
    },
    async fetchIds(query) {
      await wait();
      return sorted(query).map(getRowId);
    },
  };
}
