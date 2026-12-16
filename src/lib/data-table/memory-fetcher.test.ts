import { describe, expect, it } from "vite-plus/test";

import { createMemoryFetcher } from "./memory-fetcher";
import type { ColumnFilterRule, DataTableQuery } from "./types";

interface Item {
  id: string;
  name: string;
  status: string;
  qty: number | null;
}

const ITEMS: Item[] = [
  { id: "a", name: "Chai latte", status: "done", qty: 2 },
  { id: "b", name: "Masala chai", status: "todo", qty: 5 },
  { id: "c", name: "Coffee", status: "done", qty: 10 },
  { id: "d", name: "Green tea", status: "canceled", qty: null },
];

const fetcher = createMemoryFetcher<Item>({
  getRows: () => ITEMS,
  getRowId: (item) => item.id,
  searchColumns: ["name", "status"],
  facetColumns: ["status"],
  rangeColumns: ["qty"],
});

function query(overrides: Partial<DataTableQuery> = {}): DataTableQuery {
  return {
    page: 1,
    perPage: 10,
    sorting: [],
    filters: [],
    joinOperator: "and",
    globalFilter: "",
    utcOffsetMinutes: 0,
    ...overrides,
  };
}

const filter = (id: string, operator: ColumnFilterRule["operator"], value: string | string[]) =>
  ({ id, operator, value, variant: "text", filterId: id }) as ColumnFilterRule;

describe("createMemoryFetcher", () => {
  it("filters, searches and counts", async () => {
    const status = { ...filter("status", "inArray", ["done"]), variant: "multiSelect" } as const;
    const page = await fetcher.fetchPage(query({ filters: [status] }));
    expect(page.rows.map((row) => row.id)).toEqual(["a", "c"]);
    expect(page.totalCount).toBe(2);
    // A column's own filter doesn't narrow its facet counts.
    expect(page.facets?.status).toEqual({ done: 2, todo: 1, canceled: 1 });
    expect(page.ranges?.qty).toEqual([2, 10]);

    const search = await fetcher.fetchPage(query({ globalFilter: "CHAI" }));
    expect(search.rows.map((row) => row.id)).toEqual(["a", "b"]);
  });

  it("sorts stably and pages", async () => {
    const sorted = await fetcher.fetchPage(
      query({ sorting: [{ id: "qty", desc: true }], perPage: 2, page: 2 }),
    );
    expect(sorted.rows.map((row) => row.id)).toEqual(["a", "d"]);
    expect(sorted.pageCount).toBe(2);
  });

  it("lists every matching id for select-all", async () => {
    const ids = await fetcher.fetchIds?.(
      query({ filters: [filter("name", "iLike", "chai")], perPage: 1 }),
    );
    expect(ids).toEqual(["a", "b"]);
  });

  it("joins with or", async () => {
    const page = await fetcher.fetchPage(
      query({
        joinOperator: "or",
        filters: [filter("name", "iLike", "coffee"), filter("name", "iLike", "tea")],
      }),
    );
    expect(page.rows.map((row) => row.id)).toEqual(["c", "d"]);
  });
});
