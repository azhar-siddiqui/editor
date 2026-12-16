import { createTable, getCoreRowModel } from "@tanstack/react-table";
import { describe, expect, it } from "vite-plus/test";

import { DensityFeature } from "./density-feature";
import { FilterFeature } from "./filter-feature";

describe("custom table features", () => {
  it("keep the initial state of other features", () => {
    const table = createTable<{ id: string }>({
      _features: [DensityFeature, FilterFeature],
      data: [],
      columns: [{ accessorKey: "id" }],
      getCoreRowModel: getCoreRowModel(),
      state: {},
      onStateChange: () => {},
      renderFallbackValue: null,
      initialState: {
        sorting: [{ id: "id", desc: true }],
        columnVisibility: { id: false },
        density: "compact",
      },
    });
    expect(table.initialState.sorting).toEqual([{ id: "id", desc: true }]);
    expect(table.initialState.columnVisibility).toEqual({ id: false });
    expect(table.initialState.columnPinning).toEqual({ left: [], right: [] });
    expect(table.initialState.density).toBe("compact");
    expect(table.initialState.filters).toEqual([]);
    expect(table.initialState.joinOperator).toBe("and");
  });
});
