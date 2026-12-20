import { describe, expect, it } from "vite-plus/test";

import {
  formatPageNumber,
  hasDifferentFirstPage,
  hasOddEvenPages,
  marginLine,
  marginText,
  pageVariant,
  type HeaderFooterSettings,
} from "./header-footer";

const NONE: HeaderFooterSettings = {
  headerText: "",
  headerAlign: "left",
  footerText: "",
  footerAlign: "left",
  pageNumbers: "none",
  pageNumberFormat: "plain",
  numberFirstPage: true,
  pageNumberStyle: "decimal",
  pageNumberStart: 1,
};

describe("header and footer", () => {
  it("is empty by default", () => {
    expect(marginLine(NONE, "header")).toBeNull();
    expect(marginLine(NONE, "footer")).toBeNull();
  });

  it("puts the text in its alignment slot", () => {
    const line = marginLine({ ...NONE, headerText: " Report ", headerAlign: "right" }, "header");
    expect(line).toEqual({ left: [], center: [], right: ["Report"] });
    expect(marginLine({ ...NONE, headerText: "Report" }, "footer")).toBeNull();
  });

  it("adds the page number to the right band and slot", () => {
    const settings = {
      ...NONE,
      pageNumbers: "bottom-center",
      pageNumberFormat: "page-of",
    } as const;
    expect(marginLine(settings, "header")).toBeNull();
    const line = marginLine(settings, "footer");
    expect(marginText(line!.center, 2, 5, settings)).toBe("Page 2 of 5");
  });

  it("joins text and number sharing a slot", () => {
    const settings = {
      ...NONE,
      footerText: "Acme",
      footerAlign: "right",
      pageNumbers: "bottom-right",
    } as const;
    expect(marginText(marginLine(settings, "footer")!.right, 3, 3, settings)).toBe("Acme · 3");
  });

  it("puts outside numbers right on odd pages and left on even", () => {
    const settings = { ...NONE, pageNumbers: "top-outside" } as const;
    expect(hasOddEvenPages(settings)).toBe(true);
    expect(marginLine(settings, "header", "odd")!.right).toHaveLength(1);
    expect(marginLine(settings, "header", "even")!.left).toHaveLength(1);
    expect(marginLine(settings, "header", "first")!.right).toHaveLength(1);
    expect([1, 2, 3].map(pageVariant)).toEqual(["first", "even", "odd"]);
  });

  it("leaves the number off the first page, keeping the text", () => {
    const settings = {
      ...NONE,
      footerText: "Acme",
      pageNumbers: "bottom-right",
      numberFirstPage: false,
    } as const;
    expect(hasDifferentFirstPage(settings)).toBe(true);
    expect(marginLine(settings, "footer", "first")).toEqual({
      left: ["Acme"],
      center: [],
      right: [],
    });
    expect(marginLine({ ...settings, footerText: "" }, "footer", "first")).toBeNull();
  });

  it("formats numbers in each style, from the start number", () => {
    expect(formatPageNumber(4, "lower-roman")).toBe("iv");
    expect(formatPageNumber(14, "upper-roman")).toBe("XIV");
    expect(formatPageNumber(2, "lower-alpha")).toBe("b");
    expect(formatPageNumber(28, "upper-alpha")).toBe("BB");
    const settings = { ...NONE, pageNumberStyle: "lower-roman", pageNumberStart: 5 } as const;
    expect(marginText([{ field: "page" }], 2, 9, settings)).toBe("vi");
  });
});
