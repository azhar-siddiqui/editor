import type { TableState } from "@tanstack/react-table";
import { create } from "zustand";

import type { SavedView } from "./serialize";

/**
 * The parts of a table's state that survive navigating away and back within a session.
 * Row selection is left out on purpose: it belongs to the screen, not the table.
 */
export type SessionTableState = Pick<
  TableState,
  | "sorting"
  | "filters"
  | "joinOperator"
  | "globalFilter"
  | "pagination"
  | "columnVisibility"
  | "columnOrder"
  | "columnSizing"
  | "columnPinning"
  | "expanded"
  | "density"
>;

export interface TableViews {
  views: SavedView[];
  /** Applied when the table first opens in a session. */
  defaultViewId?: string;
  /** The view last applied or saved; its name shows in the views menu. */
  activeViewId?: string;
}

const NO_VIEWS: TableViews = { views: [] };

interface DataTableStore {
  /** Keyed by the table's `id`. Only keys the user changed are stored. */
  tables: Record<string, Partial<SessionTableState>>;
  views: Record<string, TableViews>;
  /** Tables whose saved preferences have been loaded this session. */
  hydrated: Record<string, boolean>;
  setTableState: <K extends keyof SessionTableState>(
    id: string,
    key: K,
    value: SessionTableState[K],
  ) => void;
  patchTableState: (id: string, patch: Partial<SessionTableState>) => void;
  setViews: (id: string, update: (current: TableViews) => TableViews) => void;
  markHydrated: (id: string) => void;
  resetTable: (id: string) => void;
}

export const useDataTableStore = create<DataTableStore>()((set) => ({
  tables: {},
  views: {},
  hydrated: {},
  setTableState: (id, key, value) =>
    set((store) => ({ tables: { ...store.tables, [id]: { ...store.tables[id], [key]: value } } })),
  patchTableState: (id, patch) =>
    set((store) => ({ tables: { ...store.tables, [id]: { ...store.tables[id], ...patch } } })),
  setViews: (id, update) =>
    set((store) => ({ views: { ...store.views, [id]: update(store.views[id] ?? NO_VIEWS) } })),
  markHydrated: (id) => set((store) => ({ hydrated: { ...store.hydrated, [id]: true } })),
  resetTable: (id) =>
    set((store) => {
      const { [id]: _removed, ...rest } = store.tables;
      return { tables: rest };
    }),
}));

/** The saved views of one table. Stable when nothing changed. */
export function useTableViews(id: string | undefined) {
  return useDataTableStore((store) => (id ? store.views[id] : undefined) ?? NO_VIEWS);
}
