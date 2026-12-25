import { formatNumber } from "@/lib/format";

import {
  CUSTOM_MARGIN_MM,
  fontSizeInPx,
  mmToPx,
  type MarginAlign,
  type PageNumberFormatId,
  type PageNumberPositionId,
  type PageNumberStyleId,
} from "./document-presets";

/**
 * Headers, footers and page numbers (Insert › Header & footer). The screen, the printout and the
 * Word export all draw them from the same MarginLine.
 */

export type Band = "header" | "footer";

/** Formatting on header or footer text, as the editor stores it: bold, textStyle, … */
export interface BandMark {
  type: string;
  attrs?: Record<string, unknown>;
}

/** A piece of a header's or footer's text with the same formatting. */
export interface BandRun {
  text: string;
  marks: BandMark[];
}

/** One header's or footer's line. The text holds page fields as FIELD_CHARS. */
export interface BandText {
  text: string;
  align: MarginAlign;
  /** The same text split by formatting; left out when none of it is formatted. */
  runs?: BandRun[];
}

export interface HeaderFooterSettings {
  /** The first page has its own header and footer text, as in Word. */
  differentFirstPage: boolean;
  /** Even pages have their own header and footer text; odd pages use headerText and footerText. */
  differentOddEven: boolean;
  firstHeader: BandText;
  firstFooter: BandText;
  evenHeader: BandText;
  evenFooter: BandText;
  /** Distance from the edge of the page to the header's top and the footer's bottom. */
  headerFromTopMm: number;
  footerFromBottomMm: number;
  headerText: string;
  headerAlign: MarginAlign;
  headerRuns?: BandRun[];
  footerText: string;
  footerAlign: MarginAlign;
  footerRuns?: BandRun[];
  pageNumbers: PageNumberPositionId;
  pageNumberFormat: PageNumberFormatId;
  /** Off: the first page (a cover) shows no page number, like Word's "Different first page". */
  numberFirstPage: boolean;
  pageNumberStyle: PageNumberStyleId;
  /** The number the first page gets. */
  pageNumberStart: number;
}

type PlainToken = string | { field: MarginField };

/** Text, or a field filled in per page (the page number or the page count), with formatting. */
export type MarginToken =
  | string
  | { text: string; marks: BandMark[] }
  | { field: MarginField; marks?: BandMark[] };

export type MarginField = "page" | "pages";

/** Private-use characters that stand for a page field inside a header's or footer's text. */
export const FIELD_CHARS: Record<MarginField, string> = { page: "\uE000", pages: "\uE001" };

/** Splits stored text into plain text and page fields. */
export function parseBandText(text: string): PlainToken[] {
  return text
    .split(/([\uE000\uE001])/)
    .filter((part) => part !== "")
    .map((part) => {
      if (part === FIELD_CHARS.page) return { field: "page" };
      if (part === FIELD_CHARS.pages) return { field: "pages" };
      return part;
    });
}

/** The formatting of a token; empty for plain text. */
export function tokenMarks(token: MarginToken): BandMark[] {
  return typeof token === "string" ? [] : (token.marks ?? []);
}

function withMarks(token: PlainToken, marks: BandMark[]): MarginToken {
  if (marks.length === 0) return token;
  return typeof token === "string" ? { text: token, marks } : { ...token, marks };
}

/** The tokens of a header's or footer's text, without spaces around it. */
function bandTokens({ text, runs }: BandText): MarginToken[] {
  if (text.trim() === "") return [];
  if (!runs) return parseBandText(text.trim());
  return runs.flatMap((run, index) => {
    let part = run.text;
    if (index === 0) part = part.trimStart();
    if (index === runs.length - 1) part = part.trimEnd();
    return parseBandText(part).map((token) => withMarks(token, run.marks));
  });
}

/** The page number that follows a header's or footer's text, formatted like the end of it. */
export function numberAfterText(text: BandText, number: PlainToken[]): MarginToken[] {
  const tokens = bandTokens(text);
  const last = tokens[tokens.length - 1];
  const marks = last === undefined ? [] : tokenMarks(last);
  return [" · ", ...number].map((token) => withMarks(token, marks));
}

/** What goes at the left, center and right of a header or footer. */
export type MarginLine = Record<MarginAlign, MarginToken[]>;

/** Pages whose header or footer can differ: the first page, then odd and even pages. */
export type PageVariant = "first" | "odd" | "even";

export function pageVariant(page: number): PageVariant {
  if (page === 1) return "first";
  return page % 2 === 1 ? "odd" : "even";
}

export function pageNumberTokens(format: PageNumberFormatId): PlainToken[] {
  switch (format) {
    case "plain":
      return [{ field: "page" }];
    case "page":
      return ["Page ", { field: "page" }];
    case "page-of":
      return ["Page ", { field: "page" }, " of ", { field: "pages" }];
  }
}

/** Which text a kind of page uses: its own when that option is on, or else the odd pages'. */
export function textVariant(settings: HeaderFooterSettings, variant: PageVariant): PageVariant {
  if (variant === "first" && settings.differentFirstPage) return "first";
  if (variant === "even" && settings.differentOddEven) return "even";
  return "odd";
}

const VARIANT_KEYS = {
  first: { header: "firstHeader", footer: "firstFooter" },
  even: { header: "evenHeader", footer: "evenFooter" },
} as const;

/** The text shown in a header or footer on one kind of page. */
export function bandText(
  settings: HeaderFooterSettings,
  band: Band,
  variant: PageVariant,
): BandText {
  const own = textVariant(settings, variant);
  if (own !== "odd") return settings[VARIANT_KEYS[own][band]];
  return band === "header"
    ? { text: settings.headerText, align: settings.headerAlign, runs: settings.headerRuns }
    : { text: settings.footerText, align: settings.footerAlign, runs: settings.footerRuns };
}

/** The settings change that edits the text bandText() returns. */
export function bandTextPatch(
  settings: HeaderFooterSettings,
  band: Band,
  variant: PageVariant,
  patch: Partial<BandText>,
): Partial<HeaderFooterSettings> {
  const next = { ...bandText(settings, band, variant), ...patch };
  const own = textVariant(settings, variant);
  if (own !== "odd") return { [VARIANT_KEYS[own][band]]: next };
  return band === "header"
    ? { headerText: next.text, headerAlign: next.align, headerRuns: next.runs }
    : { footerText: next.text, footerAlign: next.align, footerRuns: next.runs };
}

/** Whether any page has text of its own in the band (page numbers don't count). */
export function hasBandText(settings: HeaderFooterSettings, band: Band) {
  return (["first", "odd", "even"] as const).some(
    (variant) => bandText(settings, band, variant).text.trim() !== "",
  );
}

/** The settings change that empties the band on every page; alignments stay. */
export function removeBandText(
  settings: HeaderFooterSettings,
  band: Band,
): Partial<HeaderFooterSettings> {
  const { first, even } = VARIANT_KEYS;
  return {
    ...(band === "header"
      ? { headerText: "", headerRuns: undefined }
      : { footerText: "", footerRuns: undefined }),
    [first[band]]: { text: "", align: settings[first[band]].align },
    [even[band]]: { text: "", align: settings[even[band]].align },
  };
}

/** "First Page Header", "Even Page Footer", or just "Header" when every page has the same. */
export function bandLabel(settings: HeaderFooterSettings, band: Band, page: number) {
  const name = band === "header" ? "Header" : "Footer";
  const own = textVariant(settings, pageVariant(page));
  if (own === "first") return `First Page ${name}`;
  if (own === "even") return `Even Page ${name}`;
  return settings.differentOddEven ? `Odd Page ${name}` : name;
}

const bandKey = (settings: HeaderFooterSettings, sections: number[], page: number) =>
  `${sections[page - 1] ?? 1}-${textVariant(settings, pageVariant(page))}`;

/**
 * Where Previous and Next go from a page: the first page of the neighboring header or footer.
 * Each section has one for each kind of page. `sections` has the section number of every page.
 */
export function bandNeighbors(settings: HeaderFooterSettings, sections: number[], page: number) {
  const stops = new Map<string, number>();
  sections.forEach((_, index) => {
    const key = bandKey(settings, sections, index + 1);
    if (!stops.has(key)) stops.set(key, index + 1);
  });
  const pages = [...stops.values()];
  const current = [...stops.keys()].indexOf(bandKey(settings, sections, page));
  return { previous: pages[current - 1] ?? null, next: pages[current + 1] ?? null };
}

/** The height of a header or footer line at its default size, in CSS px (text-xs). */
const BAND_LINE_PX = 16;

/** text-xs's line height, which larger text in a header or footer scales. */
const BAND_LINE_HEIGHT = 4 / 3;

/** The height of the band's line in CSS px: the tallest text on any kind of page. */
export function bandLinePx(settings: HeaderFooterSettings, band: Band) {
  const sizes = (["first", "odd", "even"] as const)
    .flatMap((variant) => bandText(settings, band, variant).runs ?? [])
    .flatMap((run) => run.marks)
    .map((mark) => mark.attrs?.fontSize)
    .map((size) => (typeof size === "string" ? (fontSizeInPx(size) ?? 0) : 0));
  return Math.max(BAND_LINE_PX, Math.ceil(Math.max(0, ...sizes) * BAND_LINE_HEIGHT));
}

/** Space between a header or footer and the document's text, in CSS px. */
const BAND_GAP_PX = 8;

/** The most of a page's shorter side a margin may take up to make room for a header or footer. */
const MAX_BAND_MARGIN = 0.4;

const maxBandOffset = (shorterSide: number) =>
  Math.max(0, Math.floor(shorterSide * MAX_BAND_MARGIN) - BAND_LINE_PX - BAND_GAP_PX);

/** The largest header or footer distance a page has room for, in whole millimetres. */
export function maxBandDistanceMm(shorterSide: number) {
  return Math.min(CUSTOM_MARGIN_MM.max, Math.floor((maxBandOffset(shorterSide) / 96) * 25.4));
}

/** The margin in CSS px, made bigger when its header or footer reaches past it. */
export function marginWithBand(
  distanceMm: number,
  margin: number,
  shorterSide: number,
  linePx = BAND_LINE_PX,
) {
  const offset = Math.min(mmToPx(distanceMm), maxBandOffset(shorterSide));
  const limit = Math.floor(shorterSide * MAX_BAND_MARGIN);
  return Math.max(margin, Math.min(limit, offset + linePx + BAND_GAP_PX));
}

/** Whether any page shows something in the band: text or a page number. */
export function isBandUsed(settings: HeaderFooterSettings, band: Band) {
  return (["first", "odd", "even"] as const).some(
    (variant) => marginLine(settings, band, variant) !== null,
  );
}

/** Distance from the page edge in CSS px, kept small enough for the line to fit in the margin. */
export function bandOffset(mm: number, margin: number, linePx = BAND_LINE_PX) {
  return Math.max(0, Math.min(mmToPx(mm), margin - linePx));
}

/** Page numbers placed "outside" need different odd and even pages. */
export function hasOddEvenPages(settings: HeaderFooterSettings) {
  return settings.differentOddEven || settings.pageNumbers.endsWith("-outside");
}

/** Whether the first page has its own text, or leaves out the other pages' page number. */
export function hasDifferentFirstPage(settings: HeaderFooterSettings) {
  return (
    settings.differentFirstPage || (settings.pageNumbers !== "none" && !settings.numberFirstPage)
  );
}

/** The header's or footer's line on one kind of page, or null when it has nothing to show. */
export function marginLine(
  settings: HeaderFooterSettings,
  band: Band,
  variant: PageVariant = "odd",
): MarginLine | null {
  const text = bandText(settings, band, variant);
  const line = pageNumberLine(settings, band, variant);
  const tokens = bandTokens(text);
  if (tokens.length === 0) return hasTokens(line) ? line : null;
  const slot = line[text.align];
  const joined = slot.length > 0 ? [...tokens, ...numberAfterText(text, slot)] : tokens;
  return { ...line, [text.align]: joined };
}

function hasTokens(line: MarginLine) {
  return line.left.length + line.center.length + line.right.length > 0;
}

/** The page number Insert › Page number puts in the band; every slot is empty without one. */
export function pageNumberLine(
  settings: HeaderFooterSettings,
  band: Band,
  variant: PageVariant,
): Record<MarginAlign, PlainToken[]> {
  const line: Record<MarginAlign, PlainToken[]> = { left: [], center: [], right: [] };
  const [edge, align] = settings.pageNumbers.split("-");
  const numbered = variant !== "first" || settings.numberFirstPage;
  if (align && numbered && edge === (band === "header" ? "top" : "bottom")) {
    const side: MarginAlign =
      align === "outside" ? (variant === "even" ? "left" : "right") : (align as MarginAlign);
    line[side] = pageNumberTokens(settings.pageNumberFormat);
  }
  return line;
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
      if ("text" in token) return token.text;
      if (token.field === "pages") return formatNumber(pages);
      return formatPageNumber(settings.pageNumberStart - 1 + page, settings.pageNumberStyle);
    })
    .join("");
}
