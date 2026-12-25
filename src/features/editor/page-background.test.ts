import { expect, it } from "vite-plus/test";

import { watermarkSize } from "./page-background-shapes";
import { replaceOldPageColor } from "./use-document-settings";

it("replaces page colors saved before the new list, and keeps the rest", () => {
  const old = "color-mix(in oklab, var(--warning) 20%, var(--card))";
  expect(replaceOldPageColor({ pageColor: old, zoom: 2 })).toEqual({
    pageColor: "var(--page-cream)",
    zoom: 2,
  });
  expect(replaceOldPageColor({ pageColor: null })).toEqual({ pageColor: null });
});

it("fits any watermark on the page", () => {
  for (const text of ["A", "CONFIDENTIAL", "x".repeat(40), "機密".repeat(20)]) {
    const { fontSize, length } = watermarkSize(text, 1123, 794);
    expect((length + fontSize) / Math.SQRT2).toBeLessThanOrEqual(794 * 0.86);
  }
});
