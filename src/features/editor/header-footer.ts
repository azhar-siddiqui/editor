import { formatNumber } from "@/lib/format";

import type {
  MarginAlign,
  PageNumberFormatId,
  PageNumberPositionId,
  PageNumberStyleId,
} from "./document-presets";

/**
 * Headers, footers and page numbers (Insert › Header & footer). The screen, the printout and the
 * Word export all draw them from the same MarginLine.
 */

export interface HeaderFooterSettings {
  headerText: string;
  headerAlign: MarginAlign;
  footerText: string;
  footerAlign: MarginAlign;
  pageNumbers: PageNumberPositionId;
  pageNumberFormat: PageNumberFormatId;
  /** Off: the first page (a cover) shows no page number, like Word's "Different first page". */
  numberFirstPage: boolean;
  pageNumberStyle: PageNumberStyleId;
  /** The number the first page gets. */
  pageNumberStart: number;
}

/** Text, or a field filled in per page: the page number or the page count. */
export type MarginToken = string | { field: "page" | "pages" };

/** What goes at the left, center and right of a header or footer. */
export type MarginLine = Record<MarginAlign, MarginToken[]>;

/** Pages whose header or footer can differ: the first page, then odd and even pages. */
export type PageVariant = "first" | "odd" | "even";

export function pageVariant(page: number): PageVariant {
  if (page === 1) return "first";
  return page % 2 === 1 ? "odd" : "even";
}

export function pageNumberTokens(format: PageNumberFormatId): MarginToken[] {
  switch (format) {
    case "plain":
      return [{ field: "page" }];
    case "page":
      return ["Page ", { field: "page" }];
    case "page-of":
      return ["Page ", { field: "page" }, " of ", { field: "pages" }];
  }
}

/** Page numbers placed "outside" need different odd and even pages. */
export function hasOddEvenPages(settings: HeaderFooterSettings) {
  return settings.pageNumbers.endsWith("-outside");
}

/** Whether the first page leaves out a page number that the other pages show. */
export function hasDifferentFirstPage(settings: HeaderFooterSettings) {
  return settings.pageNumbers !== "none" && !settings.numberFirstPage;
}

/** The header's or footer's line on one kind of page, or null when it has nothing to show. */
export function marginLine(
  settings: HeaderFooterSettings,
  band: "header" | "footer",
  variant: PageVariant = "odd",
): MarginLine | null {
  const line: MarginLine = { left: [], center: [], right: [] };
  const text = (band === "header" ? settings.headerText : settings.footerText).trim();
  if (text) line[band === "header" ? settings.headerAlign : settings.footerAlign].push(text);

  const [edge, align] = settings.pageNumbers.split("-");
  const numbered = variant !== "first" || settings.numberFirstPage;
  if (align && numbered && edge === (band === "header" ? "top" : "bottom")) {
    const side: MarginAlign =
      align === "outside" ? (variant === "even" ? "left" : "right") : (align as MarginAlign);
    const slot = line[side];
    if (slot.length > 0) slot.push(" · ");
    slot.push(...pageNumberTokens(settings.pageNumberFormat));
  }

  return line.left.length + line.center.length + line.right.length > 0 ? line : null;
}

export type MarginBands = Record<
  PageVariant,
  { header: MarginLine | null; footer: MarginLine | null }
>;

/** The header and footer lines for every kind of page. */
export function marginBands(settings: HeaderFooterSettings): MarginBands {
  const bands = (variant: PageVariant) => ({
    header: marginLine(settings, "header", variant),
    footer: marginLine(settings, "footer", variant),
  });
  return { first: bands("first"), odd: bands("odd"), even: bands("even") };
}

const ROMAN: [number, string][] = [
  [1000, "m"],
  [900, "cm"],
  [500, "d"],
  [400, "cd"],
  [100, "c"],
  [90, "xc"],
  [50, "l"],
  [40, "xl"],
  [10, "x"],
  [9, "ix"],
  [5, "v"],
  [4, "iv"],
  [1, "i"],
];

/** A page number in a number style: 4 → "4", "d", "D", "iv" or "IV". */
export function formatPageNumber(value: number, style: PageNumberStyleId): string {
  if (style === "decimal" || value < 1) return formatNumber(value);
  if (style === "lower-alpha" || style === "upper-alpha") {
    // a … z, then aa … zz, as Word does.
    const letter = String.fromCodePoint(97 + ((value - 1) % 26)).repeat(Math.ceil(value / 26));
    return style === "upper-alpha" ? letter.toUpperCase() : letter;
  }
  let rest = value;
  let roman = "";
  for (const [amount, digits] of ROMAN) {
    while (rest >= amount) {
      roman += digits;
      rest -= amount;
    }
  }
  return style === "upper-roman" ? roman.toUpperCase() : roman;
}

/** The tokens as shown on one page (page counts from 1, before the start number applies). */
export function marginText(
  tokens: MarginToken[],
  page: number,
  pages: number,
  settings: Pick<HeaderFooterSettings, "pageNumberStyle" | "pageNumberStart">,
) {
  return tokens
    .map((token) => {
      if (typeof token === "string") return token;
      if (token.field === "pages") return formatNumber(pages);
      return formatPageNumber(settings.pageNumberStart - 1 + page, settings.pageNumberStyle);
    })
    .join("");
}
