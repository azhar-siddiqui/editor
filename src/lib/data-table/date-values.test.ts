import { describe, expect, it } from "vite-plus/test";

import { dayToMs, msToDay, rangePresets, toPickerRange } from "@/lib/data-table/date-values";

const ms = (y: number, m: number, d: number) => String(new Date(y, m - 1, d).getTime());

describe("date values", () => {
  it("round-trips local midnight", () => {
    expect(msToDay(ms(2026, 3, 9))).toBe("2026-03-09");
    expect(dayToMs("2026-03-09")).toBe(ms(2026, 3, 9));
  });

  it("treats empty and invalid values as missing", () => {
    expect(msToDay("")).toBeUndefined();
    expect(msToDay("abc")).toBeUndefined();
    expect(dayToMs(undefined)).toBe("");
    expect(dayToMs("2026-13-40")).toBe("");
  });

  it("builds picker ranges, ordered", () => {
    expect(toPickerRange(ms(2026, 3, 9), ms(2026, 3, 1))).toEqual({
      from: "2026-03-01",
      to: "2026-03-09",
    });
    expect(toPickerRange(ms(2026, 3, 9))).toEqual({ from: "2026-03-09" });
    expect(toPickerRange("", ms(2026, 3, 9))).toBeNull();
  });

  it("ends presets today", () => {
    const presets = rangePresets(new Date(2026, 2, 15));
    expect(presets.find((p) => p.label === "Last 7 days")?.value).toEqual({
      from: "2026-03-09",
      to: "2026-03-15",
    });
    expect(presets.find((p) => p.label === "Last month")?.value).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
  });
});
