import { describe, expect, it } from "vite-plus/test";

import {
  parsePreferences,
  parseViewState,
  PREFERENCES_VERSION,
  serializePreferences,
  type TablePreferences,
} from "./serialize";

const COLUMNS = ["select", "title", "status", "createdAt", "actions"];

const preferences: TablePreferences = {
  columnVisibility: { status: false },
  columnOrder: ["select", "status", "title", "createdAt", "actions"],
  columnSizing: { title: 320 },
  columnPinning: { left: ["select"], right: ["actions"] },
  density: "compact",
  pageSize: 50,
  views: [
    {
      id: "v1",
      name: "Open bugs",
      state: {
        filters: [
          {
            id: "status",
            filterId: "f1",
            variant: "multiSelect",
            operator: "inArray",
            value: ["todo"],
          },
        ],
        joinOperator: "or",
        globalFilter: "printer",
        sorting: [{ id: "createdAt", desc: true }],
        columnVisibility: {},
        columnOrder: [],
        columnPinning: { left: ["select"], right: [] },
        density: "comfortable",
      },
    },
  ],
  defaultViewId: "v1",
};

describe("preferences", () => {
  it("round-trips through JSON", () => {
    const stored = JSON.parse(JSON.stringify(serializePreferences(preferences))) as unknown;
    expect(parsePreferences(stored, COLUMNS)).toEqual(preferences);
  });

  it("drops saves from another schema version", () => {
    const stored = { ...serializePreferences(preferences), version: PREFERENCES_VERSION + 1 };
    expect(parsePreferences(stored, COLUMNS)).toBeNull();
    expect(parsePreferences(undefined, COLUMNS)).toBeNull();
    expect(parsePreferences("nonsense", COLUMNS)).toBeNull();
  });

  it("drops column ids that no longer exist instead of failing", () => {
    const parsed = parsePreferences(serializePreferences(preferences), [
      "select",
      "title",
      "actions",
    ]);
    expect(parsed?.columnVisibility).toEqual({});
    expect(parsed?.columnOrder).toEqual(["select", "title", "actions"]);
    expect(parsed?.views[0]?.state.filters).toEqual([]);
    expect(parsed?.views[0]?.state.sorting).toEqual([]);
  });

  it("ignores malformed values", () => {
    const parsed = parsePreferences(
      {
        version: PREFERENCES_VERSION,
        columnSizing: { title: -5, status: "wide", createdAt: 140 },
        density: "huge",
        pageSize: "20",
        views: [{ id: 1 }, { id: "ok", name: "Ok", state: null }],
        defaultViewId: "missing",
      },
      COLUMNS,
    );
    expect(parsed?.columnSizing).toEqual({ createdAt: 140 });
    expect(parsed?.density).toBe("default");
    expect(parsed?.pageSize).toBeUndefined();
    expect(parsed?.views.map((view) => view.id)).toEqual(["ok"]);
    expect(parsed?.defaultViewId).toBeUndefined();
  });
});

describe("parseViewState", () => {
  it("rejects filters with unknown operators or bad values", () => {
    const state = parseViewState(
      {
        filters: [
          { id: "title", filterId: "a", variant: "text", operator: "regex", value: "x" },
          { id: "title", filterId: "b", variant: "text", operator: "iLike", value: 5 },
          { id: "title", filterId: "c", variant: "text", operator: "iLike", value: "ok" },
        ],
      },
      COLUMNS,
    );
    expect(state.filters.map((filter) => filter.filterId)).toEqual(["c"]);
    expect(state.joinOperator).toBe("and");
  });
});
