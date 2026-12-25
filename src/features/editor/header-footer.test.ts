// @vitest-environment happy-dom
import { describe, expect, it } from "vite-plus/test";

import { Editor } from "@tiptap/core";

import { BAND_EXTENSIONS, bandContent, bandContentText } from "./margin-band-schema";
import {
  FIELD_CHARS,
  bandLabel,
  bandLinePx,
  bandNeighbors,
  bandOffset,
  isBandUsed,
  marginWithBand,
  maxBandDistanceMm,
  bandTextPatch,
  hasBandText,
  removeBandText,
  formatPageNumber,
  hasDifferentFirstPage,
  hasOddEvenPages,
  marginLine,
  marginText,
  pageVariant,
  type BandText,
  type HeaderFooterSettings,
} from "./header-footer";

const EMPTY = { text: "", align: "left" } as const;
const NONE: HeaderFooterSettings = {
  differentFirstPage: false,
  differentOddEven: false,
  firstHeader: EMPTY,
  firstFooter: EMPTY,
  evenHeader: EMPTY,
  evenFooter: EMPTY,
  headerFromTopMm: 12.5,
  footerFromBottomMm: 12.5,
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

const bandEditor = (text: BandText) =>
  new Editor({ extensions: BAND_EXTENSIONS, content: bandContent(text) });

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

describe("header and footer editing", () => {
  it("fills page fields in the text", () => {
    const text = `Page ${FIELD_CHARS.page} of ${FIELD_CHARS.pages}`;
    const settings: HeaderFooterSettings = { ...NONE, footerText: text, footerAlign: "center" };
    expect(marginText(marginLine(settings, "footer")!.center, 2, 5, settings)).toBe("Page 2 of 5");
  });

  it("gives the first and even pages their own text only while the option is on", () => {
    const settings: HeaderFooterSettings = {
      ...NONE,
      headerText: "Report",
      firstHeader: { text: "Cover", align: "center" },
      evenHeader: { text: "Even", align: "right" },
    };
    expect(marginLine(settings, "header", "first")!.left).toEqual(["Report"]);
    const own = { ...settings, differentFirstPage: true, differentOddEven: true };
    expect(marginLine(own, "header", "first")!.center).toEqual(["Cover"]);
    expect(marginLine(own, "header", "even")!.right).toEqual(["Even"]);
    expect(marginLine(own, "header", "odd")!.left).toEqual(["Report"]);
    expect(hasDifferentFirstPage(own)).toBe(true);
    expect(hasOddEvenPages(own)).toBe(true);
  });

  it("edits the text the page shows", () => {
    const patch = { text: "New" };
    expect(bandTextPatch(NONE, "header", "first", patch)).toEqual({
      headerText: "New",
      headerAlign: "left",
    });
    expect(bandTextPatch({ ...NONE, differentFirstPage: true }, "footer", "first", patch)).toEqual({
      firstFooter: { text: "New", align: "left" },
    });
  });

  it("removes the text from every kind of page", () => {
    const settings: HeaderFooterSettings = {
      ...NONE,
      differentFirstPage: true,
      headerText: "Report",
      firstHeader: { text: "Cover", align: "center" },
      footerText: "Acme",
    };
    const next = { ...settings, ...removeBandText(settings, "header") };
    expect(hasBandText(next, "header")).toBe(false);
    expect(hasBandText(next, "footer")).toBe(true);
  });

  it("names the band and finds its neighbors", () => {
    const first = { ...NONE, differentFirstPage: true };
    expect(bandLabel(first, "header", 1)).toBe("First Page Header");
    expect(bandLabel(first, "footer", 2)).toBe("Footer");
    expect(bandNeighbors(first, [1, 1, 1, 2], 1)).toEqual({ previous: null, next: 2 });
    expect(bandNeighbors(first, [1, 1, 1, 2], 3)).toEqual({ previous: 1, next: 4 });
    expect(bandNeighbors(NONE, [1, 1], 2)).toEqual({ previous: null, next: null });
  });

  it("keeps the line inside a small margin", () => {
    expect(bandOffset(12.5, 96)).toBe(47);
    expect(bandOffset(100, 96)).toBe(80);
    expect(bandOffset(12.5, 0)).toBe(0);
  });

  it("grows the margin for a header that reaches past it, within what the page has room for", () => {
    expect(marginWithBand(12.5, 96, 794)).toBe(96);
    // 5 cm from the top, with a 0.6 cm margin.
    expect(marginWithBand(50, 24, 794)).toBe(189 + 24);
    expect(bandOffset(50, marginWithBand(50, 24, 794))).toBe(189);
    const max = maxBandDistanceMm(794);
    expect(max).toBe(77);
    expect(marginWithBand(max + 20, 24, 794)).toBeLessThanOrEqual(794 * 0.4);
  });

  it("counts page numbers and any page's text as using the band", () => {
    expect(isBandUsed(NONE, "footer")).toBe(false);
    expect(isBandUsed({ ...NONE, pageNumbers: "bottom-center" }, "footer")).toBe(true);
    const cover = { ...NONE, firstHeader: { text: "Cover", align: "left" } } as const;
    expect(isBandUsed(cover, "header")).toBe(false);
    expect(isBandUsed({ ...cover, differentFirstPage: true }, "header")).toBe(true);
  });

  it("round-trips text and fields through the editor, on one line", () => {
    const text = `Page ${FIELD_CHARS.page} of ${FIELD_CHARS.pages}`;
    const editor = bandEditor({ text, align: "right" });
    expect(bandContentText(editor.state.doc)).toEqual({ text, align: "right" });
    editor.commands.setContent(bandContent(EMPTY));
    expect(bandContentText(editor.state.doc)).toEqual(EMPTY);
    editor.destroy();
  });

  it("formats and aligns the selected text, and keeps it", () => {
    const editor = bandEditor({ text: `Page ${FIELD_CHARS.page}`, align: "left" });
    editor.commands.selectAll();
    // What the Home tab's Font, Size, Font color, Highlight, Bold and Center run.
    editor.chain().focus().setFontFamily("Georgia, serif").run();
    editor.chain().focus().setFontSize("24px").run();
    editor.chain().focus().setColor("#ff0000").run();
    editor.chain().focus().setHighlight({ color: "#ffff00" }).run();
    editor.chain().focus().toggleBold().run();
    editor.chain().focus().setTextAlign("center").run();
    const stored = bandContentText(editor.state.doc);
    editor.destroy();

    expect(stored.align).toBe("center");
    expect(stored.runs).toHaveLength(2);
    for (const { marks } of stored.runs!) {
      expect(marks.map((mark) => mark.type).sort()).toEqual(["bold", "highlight", "textStyle"]);
      expect(marks.find((mark) => mark.type === "textStyle")?.attrs).toMatchObject({
        fontFamily: "Georgia, serif",
        fontSize: "24px",
        color: "#ff0000",
      });
    }
    const reopened = bandEditor(stored);
    expect(bandContentText(reopened.state.doc)).toEqual(stored);
    // Clear formatting goes back to plain text.
    reopened.chain().selectAll().unsetAllMarks().unsetLineHeight().run();
    expect(bandContentText(reopened.state.doc).runs).toBeUndefined();
    reopened.destroy();
  });

  it("draws the formatting, also on the page number after the text", () => {
    const marks = [{ type: "bold" }];
    const settings: HeaderFooterSettings = {
      ...NONE,
      footerText: "Acme Ltd",
      footerRuns: [
        { text: "Acme ", marks: [] },
        { text: "Ltd", marks },
      ],
      pageNumbers: "bottom-left",
    };
    const { left } = marginLine(settings, "footer")!;
    expect(left).toEqual([
      "Acme ",
      { text: "Ltd", marks },
      { text: " · ", marks },
      { field: "page", marks },
    ]);
    expect(marginText(left, 2, 3, settings)).toBe("Acme Ltd · 2");
    expect({ ...settings, ...removeBandText(settings, "footer") }.footerRuns).toBeUndefined();
  });

  it("makes room for larger text", () => {
    const marks = [{ type: "textStyle", attrs: { fontSize: "48px" } }];
    const settings = { ...NONE, headerText: "Big", headerRuns: [{ text: "Big", marks }] };
    expect(bandLinePx(NONE, "header")).toBe(16);
    expect(bandLinePx(settings, "header")).toBe(64);
    expect(marginWithBand(12.5, 96, 794, 64)).toBe(47 + 64 + 8);
  });
});
