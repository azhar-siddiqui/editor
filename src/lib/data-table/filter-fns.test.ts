import { describe, expect, it } from "vite-plus/test";

import { isFilterActive, matchesFilter, matchesFilters, matchesSearch } from "./filter-fns";
import { valueForOperator } from "./filter-operators";
import type { ColumnFilterRule, FilterOperator, FilterVariant } from "./types";

const rule = (
  variant: FilterVariant,
  operator: FilterOperator,
  value: string | string[] = "",
  id = "col",
): ColumnFilterRule => ({ id, variant, operator, value, filterId: `${id}-${operator}` });

const ms = (iso: string) => String(new Date(iso).getTime());
const TODAY = new Date("2026-12-16T12:00:00");

describe("text", () => {
  it.each([
    ["iLike", "Receipt Printer", "print", true],
    ["iLike", "Receipt Printer", "scan", false],
    ["notILike", "Receipt Printer", "PRINT", false],
    ["notILike", "Receipt Printer", "scan", true],
    ["eq", "Bug", "bug", true],
    ["eq", "Bug fix", "bug", false],
    ["ne", "Bug", "feature", true],
    ["ne", "Bug", "BUG", false],
  ] as const)("%s %j vs %j → %s", (operator, cell, value, expected) => {
    expect(matchesFilter(cell, rule("text", operator, value))).toBe(expected);
  });

  it("negative operators match empty cells", () => {
    expect(matchesFilter(null, rule("text", "notILike", "x"))).toBe(true);
    expect(matchesFilter(undefined, rule("text", "ne", "x"))).toBe(true);
  });
});

describe("empty checks (any variant)", () => {
  it.each([
    [null, true],
    [undefined, true],
    ["", true],
    [[], true],
    [Number.NaN, true],
    [0, false],
    ["a", false],
    [false, false],
  ])("isEmpty(%j) → %s", (cell, expected) => {
    expect(matchesFilter(cell, rule("text", "isEmpty"))).toBe(expected);
    expect(matchesFilter(cell, rule("text", "isNotEmpty"))).toBe(!expected);
  });
});

describe("number", () => {
  it.each([
    ["eq", 5, "5", true],
    ["eq", 5, "6", false],
    ["ne", 5, "6", true],
    ["ne", 5, "5", false],
    ["lt", 4, "5", true],
    ["lt", 5, "5", false],
    ["lte", 5, "5", true],
    ["gt", 6, "5", true],
    ["gt", 5, "5", false],
    ["gte", 5, "5", true],
  ] as const)("%s: %d vs %s → %s", (operator, cell, value, expected) => {
    expect(matchesFilter(cell, rule("number", operator, value))).toBe(expected);
  });

  it("isBetween is inclusive and either bound may be empty", () => {
    const between = (value: string[]) => rule("range", "isBetween", value);
    expect(matchesFilter(5, between(["5", "10"]))).toBe(true);
    expect(matchesFilter(10, between(["5", "10"]))).toBe(true);
    expect(matchesFilter(11, between(["5", "10"]))).toBe(false);
    expect(matchesFilter(100, between(["5", ""]))).toBe(true);
    expect(matchesFilter(1, between(["", "3"]))).toBe(true);
  });

  it("reads numeric strings and skips empty cells for comparisons", () => {
    expect(matchesFilter("7.5", rule("number", "gt", "7"))).toBe(true);
    expect(matchesFilter(null, rule("number", "gt", "0"))).toBe(false);
    expect(matchesFilter(null, rule("number", "ne", "0"))).toBe(true);
  });
});

describe("date", () => {
  const cell = new Date("2026-12-10T15:30:00");

  it.each([
    ["eq", "2026-12-10T00:00:00", true],
    ["eq", "2026-12-11T00:00:00", false],
    ["ne", "2026-12-11T00:00:00", true],
    ["ne", "2026-12-10T08:00:00", false],
    ["lt", "2026-12-11T00:00:00", true],
    ["lt", "2026-12-10T23:00:00", false],
    ["lte", "2026-12-10T00:00:00", true],
    ["gt", "2026-12-09T23:59:00", true],
    ["gt", "2026-12-10T00:00:00", false],
    ["gte", "2026-12-10T23:00:00", true],
  ] as const)("%s %s → %s (by calendar day)", (operator, value, expected) => {
    expect(matchesFilter(cell, rule("date", operator, ms(value)))).toBe(expected);
  });

  it("isBetween covers whole days at both ends", () => {
    const value = [ms("2026-12-10T23:00:00"), ms("2026-12-10T01:00:00")];
    expect(matchesFilter(cell, rule("dateRange", "isBetween", value))).toBe(true);
    expect(
      matchesFilter(cell, rule("dateRange", "isBetween", [ms("2026-12-11T00:00:00"), ""])),
    ).toBe(false);
  });

  it("accepts ISO strings and epoch ms as cell values", () => {
    const filter = rule("date", "eq", ms("2026-12-10T00:00:00"));
    expect(matchesFilter("2026-12-10T15:30:00", filter)).toBe(true);
    expect(matchesFilter(cell.getTime(), filter)).toBe(true);
  });

  it("isRelativeToToday uses day offsets from today", () => {
    const lastWeek = rule("date", "isRelativeToToday", ["-7", "0"]);
    expect(matchesFilter(cell, lastWeek, TODAY)).toBe(true);
    expect(matchesFilter(new Date("2026-12-01"), lastWeek, TODAY)).toBe(false);
    expect(matchesFilter(new Date("2026-12-17"), lastWeek, TODAY)).toBe(false);
  });
});

describe("select / multiSelect", () => {
  it.each([
    ["inArray", "done", ["done", "todo"], true],
    ["inArray", "canceled", ["done", "todo"], false],
    ["notInArray", "canceled", ["done"], true],
    ["notInArray", "done", ["done"], false],
  ] as const)("%s %s in %j → %s", (operator, cell, value, expected) => {
    expect(matchesFilter(cell, rule("multiSelect", operator, [...value]))).toBe(expected);
  });

  it("matches array cells (tags) on any element", () => {
    expect(matchesFilter(["a", "b"], rule("multiSelect", "inArray", ["b"]))).toBe(true);
    expect(matchesFilter(["a", "b"], rule("multiSelect", "notInArray", ["b"]))).toBe(false);
  });

  it("notInArray matches empty cells", () => {
    expect(matchesFilter(null, rule("select", "notInArray", ["x"]))).toBe(true);
  });
});

describe("boolean", () => {
  it.each([
    ["eq", true, "true", true],
    ["eq", false, "true", false],
    ["ne", false, "true", true],
    ["ne", true, "true", false],
    ["eq", "true", "true", true],
  ] as const)("%s %s vs %s → %s", (operator, cell, value, expected) => {
    expect(matchesFilter(cell, rule("boolean", operator, value))).toBe(expected);
  });
});

describe("inactive filters", () => {
  it("are detected", () => {
    expect(isFilterActive(rule("text", "iLike", ""))).toBe(false);
    expect(isFilterActive(rule("range", "isBetween", ["", ""]))).toBe(false);
    expect(isFilterActive(rule("multiSelect", "inArray", []))).toBe(false);
    expect(isFilterActive(rule("text", "isEmpty"))).toBe(true);
  });

  it("let every row through", () => {
    expect(matchesFilter("anything", rule("text", "eq", ""))).toBe(true);
  });
});

describe("matchesFilters (join)", () => {
  const row: Record<string, unknown> = { status: "done", hours: 4, title: "Fix printer" };
  const getValue = (id: string) => row[id];
  const isDone = rule("select", "inArray", ["done"], "status");
  const isLong = rule("number", "gt", "10", "hours");

  it("and requires every filter", () => {
    expect(matchesFilters(getValue, [isDone, isLong], "and")).toBe(false);
    expect(matchesFilters(getValue, [isDone], "and")).toBe(true);
  });

  it("or requires any filter", () => {
    expect(matchesFilters(getValue, [isDone, isLong], "or")).toBe(true);
    expect(matchesFilters(getValue, [isLong], "or")).toBe(false);
  });

  it("skips inactive filters, so a half-built filter doesn't match every row under or", () => {
    const unfinished = rule("text", "iLike", "", "title");
    expect(matchesFilters(getValue, [isLong, unfinished], "or")).toBe(false);
  });

  it("passes everything with no filters", () => {
    expect(matchesFilters(getValue, [], "or")).toBe(true);
  });

  it("supports several filters on one column", () => {
    const atLeast2 = rule("number", "gte", "2", "hours");
    const atMost5 = rule("number", "lte", "5", "hours");
    expect(matchesFilters(getValue, [atLeast2, atMost5], "and")).toBe(true);
  });
});

describe("matchesSearch", () => {
  const row: Record<string, unknown> = { code: "TASK-1001", title: "Fix Printer" };
  const getValue = (id: string) => row[id];

  it("is case-insensitive across the given columns", () => {
    expect(matchesSearch(getValue, ["code", "title"], "printer")).toBe(true);
    expect(matchesSearch(getValue, ["code"], "printer")).toBe(false);
    expect(matchesSearch(getValue, ["code"], "  ")).toBe(true);
  });
});

describe("valueForOperator", () => {
  it("keeps values whose shape still fits and resets the rest", () => {
    expect(valueForOperator("ne", "5", "eq")).toBe("5");
    expect(valueForOperator("isBetween", "5", "eq")).toEqual(["5"]);
    expect(valueForOperator("eq", ["5", "9"], "isBetween")).toBe("5");
    expect(valueForOperator("isEmpty", "5", "eq")).toBe("");
    expect(valueForOperator("lte", ["", "8"], "isBetween")).toBe("8");
  });

  it("never converts between dates and day offsets", () => {
    expect(valueForOperator("isRelativeToToday", ["1", "2"], "isBetween")).toEqual([]);
    expect(valueForOperator("eq", ["-7", "0"], "isRelativeToToday")).toBe("");
  });
});
