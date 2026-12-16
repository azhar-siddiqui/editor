import {
  getMemoOptions,
  makeStateUpdater,
  memo,
  type OnChangeFn,
  type Row,
  type RowData,
  type RowModel,
  type Table,
  type TableFeature,
  type TableState,
  type Updater,
} from "@tanstack/react-table";

import { isFilterActive, matchesFilters, matchesSearch } from "./filter-fns";
import { getDefaultFilterOperator, isArrayOperator, valueForOperator } from "./filter-operators";
import type { ColumnFilterRule, FilterOperator, FilterVariant, JoinOperator } from "./types";

/*
 * One filter model for every filter UI: the plain toolbar, the advanced filter list and the
 * command menu all edit `filters` + `joinOperator`. Client mode applies them with the row
 * models below; server mode sends them to the fetcher. TanStack's own `columnFilters` is unused,
 * because it allows one filter per column and only joins with "and".
 */

export interface FilterTableState {
  filters: ColumnFilterRule[];
  joinOperator: JoinOperator;
}

export interface FilterOptions {
  onFiltersChange?: OnChangeFn<ColumnFilterRule[]>;
  onJoinOperatorChange?: OnChangeFn<JoinOperator>;
}

export interface FilterInstance {
  setFilters: (updater: Updater<ColumnFilterRule[]>) => void;
  setJoinOperator: (updater: Updater<JoinOperator>) => void;
}

declare module "@tanstack/react-table" {
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface TableState extends FilterTableState {}
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface InitialTableState extends Partial<FilterTableState> {}
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface TableOptionsResolved<TData extends RowData> extends FilterOptions {}
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface Table<TData extends RowData> extends FilterInstance {}
}

export const FilterFeature: TableFeature = {
  // TanStack chains this through every feature: keep what earlier features set.
  getInitialState: (state) =>
    ({
      ...state,
      filters: state?.filters ?? [],
      joinOperator: state?.joinOperator ?? "and",
    }) as Partial<TableState>,
  getDefaultOptions: <TData extends RowData>(table: Table<TData>): FilterOptions => ({
    onFiltersChange: makeStateUpdater("filters", table),
    onJoinOperatorChange: makeStateUpdater("joinOperator", table),
  }),
  createTable: <TData extends RowData>(table: Table<TData>) => {
    table.setFilters = (updater) => table.options.onFiltersChange?.(updater);
    table.setJoinOperator = (updater) => table.options.onJoinOperatorChange?.(updater);
  },
};

// ---------------------------------------------------------------------------
// Helpers for filter controls
// ---------------------------------------------------------------------------

export function createFilterId() {
  return crypto.randomUUID();
}

/** True when any filter or the search narrows the rows. */
export function isTableFiltered<TData>(table: Table<TData>) {
  const { filters, globalFilter } = table.getState();
  return filters.some(isFilterActive) || Boolean(globalFilter);
}

/** Clears every filter and the search. */
export function resetTableFilters<TData>(table: Table<TData>) {
  table.setFilters([]);
  table.setGlobalFilter("");
}

/** The first filter on a column. Plain toolbar controls own exactly one filter per column. */
export function getColumnFilter<TData>(table: Table<TData>, columnId: string) {
  return table.getState().filters.find((filter) => filter.id === columnId);
}

/**
 * Sets (or with `null`, removes) the first filter on a column, keeping its position and id.
 * Other filters on the column, e.g. from the advanced filter list, are left alone.
 */
export function setColumnFilter<TData>(
  table: Table<TData>,
  columnId: string,
  next: { operator: FilterOperator; variant: FilterVariant; value: string | string[] } | null,
) {
  table.setFilters((filters) => {
    const index = filters.findIndex((filter) => filter.id === columnId);
    if (next === null) return index === -1 ? filters : filters.filter((_, i) => i !== index);
    const current = filters[index];
    const rule: ColumnFilterRule = {
      id: columnId,
      filterId: current?.filterId ?? createFilterId(),
      ...next,
    };
    return index === -1 ? [...filters, rule] : filters.map((f, i) => (i === index ? rule : f));
  });
}

// ---------------------------------------------------------------------------
// Client-side row models
// ---------------------------------------------------------------------------

function toRowModel<TData>(rows: Row<TData>[]): RowModel<TData> {
  const flatRows: Row<TData>[] = [];
  const rowsById: Record<string, Row<TData>> = {};
  const add = (row: Row<TData>) => {
    flatRows.push(row);
    rowsById[row.id] = row;
    row.subRows.forEach(add);
  };
  rows.forEach(add);
  return { rows, flatRows, rowsById };
}

/** Filters top-level rows (sub-rows follow their parent) with the given rules and search. */
function filterRows<TData>(
  table: Table<TData>,
  preRowModel: RowModel<TData>,
  filters: ColumnFilterRule[],
  joinOperator: JoinOperator,
  search: string,
): RowModel<TData> {
  const columns = table.getAllLeafColumns();
  const columnIds = new Set(columns.map((column) => column.id));
  // Saved filters may name columns that no longer exist; skip them instead of crashing.
  const rules = filters.filter((filter) => columnIds.has(filter.id) && isFilterActive(filter));
  const searchIds = search ? columns.filter((c) => c.getCanGlobalFilter()).map((c) => c.id) : [];
  if (rules.length === 0 && !search) return preRowModel;

  const today = new Date();
  return toRowModel(
    preRowModel.rows.filter((row) => {
      const getValue = (columnId: string) => row.getValue(columnId);
      return (
        matchesSearch(getValue, searchIds, search) &&
        matchesFilters(getValue, rules, joinOperator, today)
      );
    }),
  );
}

function searchText(globalFilter: unknown) {
  return typeof globalFilter === "string" ? globalFilter : "";
}

/** Replaces TanStack's `getFilteredRowModel` to apply `filters` + `joinOperator` + search. */
export function getDataTableFilteredRowModel<TData extends RowData>() {
  return (table: Table<TData>) =>
    memo(
      () => [
        table.getPreFilteredRowModel(),
        table.getState().filters,
        table.getState().joinOperator,
        table.getState().globalFilter as unknown,
      ],
      (preRowModel, filters, joinOperator, globalFilter) =>
        filterRows(table, preRowModel, filters, joinOperator, searchText(globalFilter)),
      getMemoOptions(table.options, "debugTable", "getFilteredRowModel", () =>
        table._autoResetPageIndex(),
      ),
    );
}

/**
 * Replaces TanStack's `getFacetedRowModel`: rows that pass every filter except the column's own,
 * so faceted counts show what picking another value would return.
 */
export function getDataTableFacetedRowModel<TData extends RowData>() {
  return (table: Table<TData>, columnId: string) =>
    memo(
      () => [
        table.getPreFilteredRowModel(),
        table.getState().filters,
        table.getState().joinOperator,
        table.getState().globalFilter as unknown,
      ],
      (preRowModel, filters, joinOperator, globalFilter) =>
        filterRows(
          table,
          preRowModel,
          filters.filter((filter) => filter.id !== columnId),
          joinOperator,
          searchText(globalFilter),
        ),
      getMemoOptions(table.options, "debugTable", "getFacetedRowModel"),
    );
}

/** Adds a filter on a column with the variant's default operator and no value yet. */
export function addFilter<TData>(table: Table<TData>, columnId: string) {
  const variant = table.getColumn(columnId)?.columnDef.meta?.variant ?? "text";
  const operator = getDefaultFilterOperator(variant);
  const rule: ColumnFilterRule = {
    id: columnId,
    filterId: createFilterId(),
    variant,
    operator,
    value: isArrayOperator(operator) ? [] : "",
  };
  table.setFilters((filters) => [...filters, rule]);
  return rule;
}

/**
 * Changes one filter. A new column resets the operator and value; a new operator keeps the
 * value when its shape still fits.
 */
export function updateFilter<TData>(
  table: Table<TData>,
  filterId: string,
  patch: Partial<Pick<ColumnFilterRule, "id" | "operator" | "value">>,
) {
  table.setFilters((filters) =>
    filters.map((filter) => {
      if (filter.filterId !== filterId) return filter;
      if (patch.id !== undefined && patch.id !== filter.id) {
        const variant = table.getColumn(patch.id)?.columnDef.meta?.variant ?? "text";
        const operator = getDefaultFilterOperator(variant);
        return {
          ...filter,
          id: patch.id,
          variant,
          operator,
          value: valueForOperator(operator, []),
        };
      }
      if (patch.operator !== undefined && patch.operator !== filter.operator) {
        return {
          ...filter,
          operator: patch.operator,
          value: valueForOperator(patch.operator, patch.value ?? filter.value, filter.operator),
        };
      }
      return patch.value === undefined ? filter : { ...filter, value: patch.value };
    }),
  );
}

export function removeFilter<TData>(table: Table<TData>, filterId: string) {
  table.setFilters((filters) => filters.filter((filter) => filter.filterId !== filterId));
}

/** Columns that can be filtered: those with a `meta.variant`. */
export function getFilterableColumns<TData>(table: Table<TData>) {
  return table
    .getAllLeafColumns()
    .filter((column) => column.getCanFilter() && column.columnDef.meta?.variant);
}
