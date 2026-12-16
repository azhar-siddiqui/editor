import { describe, expect, it } from "vite-plus/test";

import type { SessionTableState } from "@/lib/data-table/store";
import { toDataTableQuery } from "./use-data-table";

const state: SessionTableState = {
  sorting: [{ id: "createdAt", desc: true }],
  filters: [
    { id: "title", filterId: "f1", variant: "text", operator: "iLike", value: "tax" },
    { id: "status", filterId: "f2", variant: "multiSelect", operator: "inArray", value: [] },
  ],
  joinOperator: "or",
  globalFilter: "  receipt ",
  pagination: { pageIndex: 2, pageSize: 50 },
  columnVisibility: {},
  columnOrder: [],
  columnSizing: {},
  columnPinning: {},
  expanded: {},
  density: "default",
};

describe("toDataTableQuery", () => {
  it("sends 1-based pages, active filters only, and a trimmed search", () => {
    const query = toDataTableQuery(state);
    expect(query.page).toBe(3);
    expect(query.perPage).toBe(50);
    expect(query.filters).toEqual([
      { id: "title", filterId: "", variant: "text", operator: "iLike", value: "tax" },
    ]);
    expect(query.joinOperator).toBe("or");
    expect(query.globalFilter).toBe("receipt");
    expect(query.sorting).toEqual([{ id: "createdAt", desc: true }]);
  });
});
