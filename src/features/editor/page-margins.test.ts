import { describe, expect, it } from "vite-plus/test";

import { marginsDetail, parseMarginCentimetres } from "./page-margins-menu";
import { marginsPx, resolveMargins } from "./use-document-settings";

const CUSTOM = { topMm: 30, bottomMm: 20, leftMm: 15, rightMm: 25 };

describe("page margins", () => {
  it("keeps the pixel margins documents were laid out with", () => {
    expect(marginsPx(resolveMargins("normal", CUSTOM), 794, 1123)).toEqual({
      marginTop: 96,
      marginBottom: 96,
      marginLeft: 96,
      marginRight: 96,
    });
    expect(marginsPx(resolveMargins("moderate", CUSTOM), 794, 1123)).toMatchObject({
      marginTop: 96,
      marginLeft: 72,
    });
  });

  it("uses each custom side", () => {
    const custom = resolveMargins("custom", CUSTOM);
    expect(custom.label).toBe("Custom");
    expect(marginsPx(custom, 794, 1123)).toEqual({
      marginTop: 113,
      marginBottom: 76,
      marginLeft: 57,
      marginRight: 94,
    });
    expect(marginsDetail(custom)).toBe("T 3 · B 2 · L 1.5 · R 2.5 cm");
    expect(marginsDetail(resolveMargins("normal", CUSTOM))).toMatch(/^2[.,]54 cm all sides$/);
  });

  it("keeps each margin within 30% of a small page", () => {
    const wide = { topMm: 100, bottomMm: 0, leftMm: 100, rightMm: 100 };
    // 300 × 400 px: at most 90 px a side.
    expect(marginsPx(wide, 300, 400)).toEqual({
      marginTop: 90,
      marginBottom: 0,
      marginLeft: 90,
      marginRight: 90,
    });
  });

  it("reads margins typed in centimetres", () => {
    expect(parseMarginCentimetres("2,5")).toBe(25);
    expect(parseMarginCentimetres("0")).toBe(0);
    expect(parseMarginCentimetres("")).toBeNull();
    expect(parseMarginCentimetres("-1")).toBeNull();
    expect(parseMarginCentimetres("11")).toBeNull();
    expect(parseMarginCentimetres("abc")).toBeNull();
  });
});
