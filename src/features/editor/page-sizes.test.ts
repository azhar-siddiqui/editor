import { describe, expect, it } from "vite-plus/test";

import { PAGE_SIZES, mmToPx } from "./document-presets";
import { pageSizeDetail } from "./page-size-menu";
import { resolvePageSize } from "./use-document-settings";

const px = (id: string) => {
  const size = PAGE_SIZES.find((p) => p.id === id)!;
  return [mmToPx(size.widthMm), mmToPx(size.heightMm)];
};

describe("page sizes", () => {
  it("keeps the pixel sizes documents were laid out with", () => {
    expect(px("a4")).toEqual([794, 1123]);
    expect(px("letter")).toEqual([816, 1056]);
    expect(px("legal")).toEqual([816, 1344]);
  });

  it("has unique ids and portrait sizes", () => {
    expect(new Set(PAGE_SIZES.map((p) => p.id)).size).toBe(PAGE_SIZES.length);
    for (const size of PAGE_SIZES) expect(size.widthMm).toBeLessThanOrEqual(size.heightMm);
  });

  it("shows sizes in centimetres", () => {
    expect(pageSizeDetail(PAGE_SIZES.find((p) => p.id === "letter")!)).toMatch(
      /^21[.,]59 × 27[.,]94 cm$/,
    );
    const custom = resolvePageSize("custom", { widthMm: 120, heightMm: 180 });
    expect(custom.label).toBe("Custom size");
    expect(pageSizeDetail(custom)).toBe("12 × 18 cm");
  });
});
