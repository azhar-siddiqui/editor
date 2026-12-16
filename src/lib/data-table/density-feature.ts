import {
  makeStateUpdater,
  type OnChangeFn,
  type RowData,
  type Table,
  type TableFeature,
  type TableState,
  type Updater,
} from "@tanstack/react-table";

/** Row height. Lives in the table's own state so every part of the table can read it. */
export type Density = "compact" | "default" | "comfortable";

export const DENSITIES: readonly Density[] = ["compact", "default", "comfortable"];

export interface DensityTableState {
  density: Density;
}

export interface DensityOptions {
  onDensityChange?: OnChangeFn<Density>;
}

export interface DensityInstance {
  setDensity: (updater: Updater<Density>) => void;
}

// TanStack's documented way to add custom state (v8 "custom features").
declare module "@tanstack/react-table" {
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface TableState extends DensityTableState {}
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface InitialTableState extends Partial<DensityTableState> {}
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface TableOptionsResolved<TData extends RowData> extends DensityOptions {}
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface Table<TData extends RowData> extends DensityInstance {}
}

export const DensityFeature: TableFeature = {
  // TanStack chains this through every feature: keep what earlier features set.
  getInitialState: (state) =>
    ({ ...state, density: state?.density ?? "default" }) as Partial<TableState>,
  getDefaultOptions: <TData extends RowData>(table: Table<TData>): DensityOptions => ({
    onDensityChange: makeStateUpdater("density", table),
  }),
  createTable: <TData extends RowData>(table: Table<TData>) => {
    table.setDensity = (updater) => table.options.onDensityChange?.(updater);
  },
};
