import type { Table } from "@tanstack/react-table";

import { createFilterId } from "./filter-feature";
import type { SavedView, ViewState } from "./serialize";
import { useDataTableStore } from "./store";

/** The current state of everything a saved view restores. */
export function getViewState<TData>(table: Table<TData>): ViewState {
  const state = table.getState();
  return {
    filters: state.filters,
    joinOperator: state.joinOperator,
    globalFilter: typeof state.globalFilter === "string" ? state.globalFilter : "",
    sorting: state.sorting,
    columnVisibility: state.columnVisibility,
    columnOrder: state.columnOrder,
    columnPinning: state.columnPinning,
    density: state.density,
  };
}

/** The view state of the table's defaults ("All rows"). */
export function getDefaultViewState<TData>(table: Table<TData>): ViewState {
  const initial = table.initialState;
  return {
    filters: initial.filters,
    joinOperator: initial.joinOperator,
    globalFilter: typeof initial.globalFilter === "string" ? initial.globalFilter : "",
    sorting: initial.sorting,
    columnVisibility: initial.columnVisibility,
    columnOrder: initial.columnOrder,
    columnPinning: initial.columnPinning,
    density: initial.density,
  };
}

/** Stable comparison: filter ids are per-session, so they don't count. */
function normalize(state: ViewState) {
  return JSON.stringify({
    ...state,
    filters: state.filters.map(({ filterId: _id, ...filter }) => filter),
    columnVisibility: Object.fromEntries(
      Object.entries(state.columnVisibility).filter(([, visible]) => !visible),
    ),
  });
}

export function isSameViewState(a: ViewState, b: ViewState) {
  return normalize(a) === normalize(b);
}

/** Applies a view (or the defaults for `null`) and resets to the first page. */
export function applyViewState<TData>(table: Table<TData>, view: ViewState) {
  const id = table.options.meta?.dataTableId;
  const { pagination } = table.getState();
  const patch = {
    ...view,
    // Fresh filter ids so list rendering and drag and drop never see duplicates.
    filters: view.filters.map((filter) => ({ ...filter, filterId: createFilterId() })),
    pagination: { ...pagination, pageIndex: 0 },
  };
  if (id) {
    useDataTableStore.getState().patchTableState(id, patch);
    return;
  }
  table.setFilters(patch.filters);
  table.setJoinOperator(patch.joinOperator);
  table.setGlobalFilter(patch.globalFilter);
  table.setSorting(patch.sorting);
  table.setColumnVisibility(patch.columnVisibility);
  table.setColumnOrder(patch.columnOrder);
  table.setColumnPinning(patch.columnPinning);
  table.setDensity(patch.density);
  table.setPagination(patch.pagination);
}

// ---------------------------------------------------------------------------
// Saved views (stored per table id, persisted with the table's preferences)
// ---------------------------------------------------------------------------

function tableId<TData>(table: Table<TData>) {
  const id = table.options.meta?.dataTableId;
  if (!id) throw new Error("Saved views need a table built with useDataTable (it sets the id).");
  return id;
}

function updateViews<TData>(
  table: Table<TData>,
  update: Parameters<ReturnType<typeof useDataTableStore.getState>["setViews"]>[1],
) {
  useDataTableStore.getState().setViews(tableId(table), update);
}

export function saveNewView<TData>(table: Table<TData>, name: string): SavedView {
  const view: SavedView = { id: createFilterId(), name, state: getViewState(table) };
  updateViews(table, (current) => ({
    ...current,
    views: [...current.views, view],
    activeViewId: view.id,
  }));
  return view;
}

/** Overwrites a view with the table's current state. */
export function updateView<TData>(table: Table<TData>, viewId: string) {
  const state = getViewState(table);
  updateViews(table, (current) => ({
    ...current,
    views: current.views.map((view) => (view.id === viewId ? { ...view, state } : view)),
    activeViewId: viewId,
  }));
}

export function renameView<TData>(table: Table<TData>, viewId: string, name: string) {
  updateViews(table, (current) => ({
    ...current,
    views: current.views.map((view) => (view.id === viewId ? { ...view, name } : view)),
  }));
}

export function deleteView<TData>(table: Table<TData>, viewId: string) {
  updateViews(table, (current) => ({
    views: current.views.filter((view) => view.id !== viewId),
    defaultViewId: current.defaultViewId === viewId ? undefined : current.defaultViewId,
    activeViewId: current.activeViewId === viewId ? undefined : current.activeViewId,
  }));
}

/** Makes a view open by default (or, with `undefined`, the table's own defaults). */
export function setDefaultView<TData>(table: Table<TData>, viewId: string | undefined) {
  updateViews(table, (current) => ({ ...current, defaultViewId: viewId }));
}

/** Applies a saved view, or the table's defaults for `null`. */
export function selectView<TData>(table: Table<TData>, view: SavedView | null) {
  applyViewState(table, view ? view.state : getDefaultViewState(table));
  updateViews(table, (current) => ({ ...current, activeViewId: view?.id }));
}
