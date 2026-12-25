/**
 * Choices the document editor offers. These describe document content (what the user writes),
 * not app chrome, so fonts and colors here are the document's own, picked by the user.
 * Colors are app tokens so documents follow light and dark themes.
 */

export type FontGroup = "sans" | "serif" | "mono" | "installed";

export const FONT_GROUPS: { id: FontGroup; label: string }[] = [
  { id: "sans", label: "Sans serif" },
  { id: "serif", label: "Serif" },
  { id: "mono", label: "Monospace" },
  { id: "installed", label: "On this computer" },
];

export interface FontOption {
  label: string;
  /** The CSS font stack. Bundled variable fonts start with "<Name> Variable" (fonts.css). */
  value: string;
  group: FontGroup;
  /** Weights the font has, from 100 to 900. */
  weights: readonly number[];
  /** Whether it has real italics (otherwise the browser slants it). */
  italic: boolean;
}

const range = (from: number, to: number) =>
  [100, 200, 300, 400, 500, 600, 700, 800, 900].filter((w) => w >= from && w <= to);

/**
 * Fonts for document text. Bundled ones ship with the app (fonts.css) and look the same
 * everywhere; "installed" ones are common macOS fonts, listed only where present
 * (use-installed-fonts.ts), with a bundled fallback.
 */
export const DOCUMENT_FONTS: FontOption[] = [
  {
    label: "Inter",
    value: "Inter Variable, sans-serif",
    group: "sans",
    weights: range(100, 900),
    italic: true,
  },
  {
    label: "Geist",
    value: "Geist Variable, sans-serif",
    group: "sans",
    weights: range(100, 900),
    italic: true,
  },
  {
    label: "Roboto",
    value: "Roboto Variable, sans-serif",
    group: "sans",
    weights: range(100, 900),
    italic: true,
  },
  {
    label: "Open Sans",
    value: "Open Sans Variable, sans-serif",
    group: "sans",
    weights: range(300, 800),
    italic: true,
  },
  {
    label: "Lato",
    value: "Lato, sans-serif",
    group: "sans",
    weights: [100, 300, 400, 700, 900],
    italic: true,
  },
  {
    label: "Montserrat",
    value: "Montserrat Variable, sans-serif",
    group: "sans",
    weights: range(100, 900),
    italic: true,
  },
  {
    label: "Poppins",
    value: "Poppins, sans-serif",
    group: "sans",
    weights: range(100, 900),
    italic: true,
  },
  {
    label: "Nunito",
    value: "Nunito Variable, sans-serif",
    group: "sans",
    weights: range(200, 900),
    italic: true,
  },
  {
    label: "Raleway",
    value: "Raleway Variable, sans-serif",
    group: "sans",
    weights: range(100, 900),
    italic: true,
  },
  {
    label: "Work Sans",
    value: "Work Sans Variable, sans-serif",
    group: "sans",
    weights: range(100, 900),
    italic: true,
  },
  {
    label: "System UI",
    value: "system-ui, sans-serif",
    group: "sans",
    weights: [400, 700],
    italic: true,
  },
  { label: "Georgia", value: "Georgia, serif", group: "serif", weights: [400, 700], italic: true },
  {
    label: "Times New Roman",
    value: "Times New Roman, serif",
    group: "serif",
    weights: [400, 700],
    italic: true,
  },
  {
    label: "Merriweather",
    value: "Merriweather Variable, serif",
    group: "serif",
    weights: range(300, 900),
    italic: true,
  },
  {
    label: "Lora",
    value: "Lora Variable, serif",
    group: "serif",
    weights: range(400, 700),
    italic: true,
  },
  {
    label: "Playfair Display",
    value: "Playfair Display Variable, serif",
    group: "serif",
    weights: range(400, 900),
    italic: true,
  },
  {
    label: "Source Serif 4",
    value: "Source Serif 4 Variable, serif",
    group: "serif",
    weights: range(200, 900),
    italic: true,
  },
  {
    label: "EB Garamond",
    value: "EB Garamond Variable, serif",
    group: "serif",
    weights: range(400, 800),
    italic: true,
  },
  {
    label: "Monospace",
    value: "ui-monospace, monospace",
    group: "mono",
    weights: [400, 700],
    italic: true,
  },
  {
    label: "Fira Code",
    value: "Fira Code Variable, monospace",
    group: "mono",
    weights: range(300, 700),
    italic: false,
  },
  {
    label: "JetBrains Mono",
    value: "JetBrains Mono Variable, monospace",
    group: "mono",
    weights: range(100, 800),
    italic: true,
  },
  {
    label: "Source Code Pro",
    value: "Source Code Pro Variable, monospace",
    group: "mono",
    weights: range(200, 900),
    italic: true,
  },
  {
    label: "Helvetica Neue",
    value: "Helvetica Neue, Inter Variable, sans-serif",
    group: "installed",
    weights: [100, 200, 300, 400, 500, 700],
    italic: true,
  },
  {
    label: "Avenir Next",
    value: "Avenir Next, Inter Variable, sans-serif",
    group: "installed",
    weights: [200, 400, 500, 600, 700, 800],
    italic: true,
  },
  {
    label: "Futura",
    value: "Futura, Inter Variable, sans-serif",
    group: "installed",
    weights: [500, 700],
    italic: true,
  },
  {
    label: "Gill Sans",
    value: "Gill Sans, Inter Variable, sans-serif",
    group: "installed",
    weights: [300, 400, 600, 700],
    italic: true,
  },
  {
    label: "Optima",
    value: "Optima, Inter Variable, sans-serif",
    group: "installed",
    weights: [400, 700, 800],
    italic: true,
  },
  {
    label: "Arial",
    value: "Arial, Inter Variable, sans-serif",
    group: "installed",
    weights: [400, 700],
    italic: true,
  },
  {
    label: "Verdana",
    value: "Verdana, Inter Variable, sans-serif",
    group: "installed",
    weights: [400, 700],
    italic: true,
  },
  {
    label: "Trebuchet MS",
    value: "Trebuchet MS, Inter Variable, sans-serif",
    group: "installed",
    weights: [400, 700],
    italic: true,
  },
  {
    label: "Palatino",
    value: "Palatino, Georgia, serif",
    group: "installed",
    weights: [400, 700],
    italic: true,
  },
  {
    label: "Baskerville",
    value: "Baskerville, Georgia, serif",
    group: "installed",
    weights: [400, 600, 700],
    italic: true,
  },
  {
    label: "Didot",
    value: "Didot, Georgia, serif",
    group: "installed",
    weights: [400, 700],
    italic: true,
  },
  {
    label: "Hoefler Text",
    value: "Hoefler Text, Georgia, serif",
    group: "installed",
    weights: [400, 700, 900],
    italic: true,
  },
  {
    label: "American Typewriter",
    value: "American Typewriter, Courier New, monospace",
    group: "installed",
    weights: [300, 400, 600, 700],
    italic: false,
  },
  {
    label: "Courier New",
    value: "Courier New, ui-monospace, monospace",
    group: "installed",
    weights: [400, 700],
    italic: true,
  },
  {
    label: "Menlo",
    value: "Menlo, ui-monospace, monospace",
    group: "installed",
    weights: [400, 700],
    italic: true,
  },
];

/** Names for font weights, as Word and font menus show them. */
export const FONT_WEIGHT_NAMES: Record<number, string> = {
  100: "Thin",
  200: "Extra Light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Extra Bold",
  900: "Black",
};

/** The font option for a CSS font stack, matched by its first family. */
export function findFont(stack: string | null | undefined): FontOption | undefined {
  if (!stack) return undefined;
  const first = (s: string) =>
    s
      .split(",")[0]
      ?.trim()
      .replace(/^["']|["']$/g, "")
      .toLowerCase();
  return DOCUMENT_FONTS.find((font) => first(font.value) === first(stack));
}

export const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];

export const LINE_HEIGHTS = ["1", "1.15", "1.5", "2", "2.5", "3"];

export interface ColorOption {
  label: string;
  value: string;
}

export const TEXT_COLORS: ColorOption[] = [
  { label: "Brand", value: "var(--primary)" },
  { label: "Red", value: "var(--destructive)" },
  { label: "Orange", value: "var(--warning)" },
  { label: "Green", value: "var(--success)" },
  { label: "Blue", value: "var(--info)" },
  { label: "Gray", value: "var(--muted-foreground)" },
];

export const HIGHLIGHT_COLORS: ColorOption[] = [
  { label: "Yellow", value: "color-mix(in oklch, var(--warning) 30%, transparent)" },
  { label: "Green", value: "color-mix(in oklch, var(--success) 25%, transparent)" },
  { label: "Blue", value: "color-mix(in oklch, var(--info) 25%, transparent)" },
  { label: "Red", value: "color-mix(in oklch, var(--destructive) 25%, transparent)" },
  { label: "Brand", value: "color-mix(in oklch, var(--primary) 25%, transparent)" },
];

/** Page colors (Design › Page color): pale tokens, so text stays readable. */
export const PAGE_COLORS: ColorOption[] = [
  { label: "Cream", value: "var(--page-cream)" },
  { label: "Mint", value: "var(--page-mint)" },
  { label: "Sky", value: "var(--page-sky)" },
  { label: "Lavender", value: "var(--page-lavender)" },
  { label: "Rose", value: "var(--page-rose)" },
  { label: "Gray", value: "var(--page-gray)" },
];

/** Watermark texts (Design › Watermark); any other text is a custom watermark. */
export const WATERMARKS = [
  { label: "Confidential", text: "CONFIDENTIAL" },
  { label: "Draft", text: "DRAFT" },
  { label: "Do not copy", text: "DO NOT COPY" },
  { label: "Sample", text: "SAMPLE" },
  { label: "Urgent", text: "URGENT" },
] as const;

/** Page borders (Design › Page borders): line width and dashes in CSS px. */
export const PAGE_BORDERS = [
  { id: "thin", label: "Thin", width: 1 },
  { id: "thick", label: "Thick", width: 3 },
  { id: "double", label: "Double", width: 1 },
  { id: "dashed", label: "Dashed", width: 1.5, dash: "8 5" },
  { id: "dotted", label: "Dotted", width: 2, dash: "2 4" },
] as const satisfies readonly { id: string; label: string; width: number; dash?: string }[];

export type PageBorderId = (typeof PAGE_BORDERS)[number]["id"] | "none";

/** Paragraph styles shown in the Home tab gallery and the properties panel. */
export type StyleId =
  | "normal"
  | "no-spacing"
  | "heading-1"
  | "heading-2"
  | "heading-3"
  | "heading-4"
  | "heading-5"
  | "heading-6"
  | "title"
  | "subtitle"
  | "subtle-emphasis"
  | "intense-emphasis"
  | "quote"
  | "intense-quote"
  | "caption";

export interface StyleOption {
  id: StyleId;
  label: string;
}

export const PARAGRAPH_STYLES: StyleOption[] = [
  { id: "normal", label: "Normal" },
  { id: "no-spacing", label: "No Spacing" },
  { id: "heading-1", label: "Heading 1" },
  { id: "heading-2", label: "Heading 2" },
  { id: "heading-3", label: "Heading 3" },
  { id: "heading-4", label: "Heading 4" },
  { id: "heading-5", label: "Heading 5" },
  { id: "heading-6", label: "Heading 6" },
  { id: "title", label: "Title" },
  { id: "subtitle", label: "Subtitle" },
  { id: "subtle-emphasis", label: "Subtle Emphasis" },
  { id: "intense-emphasis", label: "Intense Emphasis" },
  { id: "quote", label: "Quote" },
  { id: "intense-quote", label: "Intense Quote" },
  { id: "caption", label: "Caption" },
];

/** Numbering schemes for numbered lists, from the numbering library next to the list button. */
export type NumberingId =
  | "decimal"
  | "upper-alpha"
  | "decimal-zero"
  | "paren"
  | "legal"
  | "roman"
  | "article";

export interface NumberingOption {
  id: NumberingId;
  label: string;
  /** Sample markers for the picker tile: level (0–2) and marker, one per line. */
  sample: [level: 0 | 1 | 2, marker: string][];
}

/** Markers per level live in editor.css (`ol[data-numbering]`) and export-docx.ts. */
export const NUMBERING_FORMATS: NumberingOption[] = [
  {
    id: "decimal",
    label: "1. a. i.",
    sample: [
      [0, "1."],
      [1, "a."],
      [1, "b."],
      [2, "i."],
      [0, "2."],
    ],
  },
  {
    id: "upper-alpha",
    label: "A. a. i.",
    sample: [
      [0, "A."],
      [1, "a."],
      [1, "b."],
      [2, "i."],
      [0, "B."],
    ],
  },
  {
    id: "decimal-zero",
    label: "01. a. i.",
    sample: [
      [0, "01."],
      [1, "a."],
      [1, "b."],
      [2, "i."],
      [0, "02."],
    ],
  },
  {
    id: "paren",
    label: "1) a) i)",
    sample: [
      [0, "1)"],
      [1, "a)"],
      [1, "b)"],
      [2, "i)"],
      [0, "2)"],
    ],
  },
  {
    id: "legal",
    label: "1. 1.1. 1.1.1.",
    sample: [
      [0, "1."],
      [1, "1.1."],
      [1, "1.2."],
      [2, "1.2.1."],
      [0, "2."],
    ],
  },
  {
    id: "roman",
    label: "I. A. 1.",
    sample: [
      [0, "I."],
      [1, "A."],
      [1, "B."],
      [2, "1."],
      [0, "II."],
    ],
  },
  {
    id: "article",
    label: "Article I. Section 1.01",
    sample: [
      [0, "Article I."],
      [1, "Section 1.01"],
      [1, "Section 1.02"],
      [2, "(a)"],
      [0, "Article II."],
    ],
  },
];

/** Bullets for bulleted lists, from the bullet library next to the list button. */
export type BulletId = "disc" | "circle" | "square" | "diamond" | "arrow" | "check" | "dash";

export interface BulletOption {
  id: BulletId;
  label: string;
  /** The first level's bullet; deeper levels keep ◦ and ▪. Also used in editor.css. */
  symbol: string;
}

export const BULLET_FORMATS: BulletOption[] = [
  { id: "disc", label: "Filled round bullet", symbol: "•" },
  { id: "circle", label: "Hollow round bullet", symbol: "○" },
  { id: "square", label: "Filled square bullet", symbol: "■" },
  { id: "diamond", label: "Diamond bullet", symbol: "◆" },
  { id: "arrow", label: "Arrow bullet", symbol: "➢" },
  { id: "check", label: "Check mark bullet", symbol: "✓" },
  { id: "dash", label: "Dash bullet", symbol: "–" },
];

/** Design tab themes: heading color and font pairing, applied to the whole page. */
export interface DocumentTheme {
  id: string;
  label: string;
  headingColor: string;
  headingFont: string;
  bodyFont: string;
}

export const DOCUMENT_THEMES: DocumentTheme[] = [
  {
    id: "office",
    label: "Office",
    headingColor: "var(--primary)",
    headingFont: "Inter Variable, sans-serif",
    bodyFont: "Inter Variable, sans-serif",
  },
  {
    id: "classic",
    label: "Classic",
    headingColor: "var(--foreground)",
    headingFont: "Georgia, serif",
    bodyFont: "Georgia, serif",
  },
  {
    id: "modern",
    label: "Modern",
    headingColor: "var(--info)",
    headingFont: "Geist Variable, sans-serif",
    bodyFont: "Inter Variable, sans-serif",
  },
  {
    id: "fresh",
    label: "Fresh",
    headingColor: "var(--success)",
    headingFont: "Geist Variable, sans-serif",
    bodyFont: "Geist Variable, sans-serif",
  },
  {
    id: "warm",
    label: "Warm",
    headingColor: "var(--warning)",
    headingFont: "Times New Roman, serif",
    bodyFont: "Inter Variable, sans-serif",
  },
];

export const PARAGRAPH_SPACINGS = [
  { id: "compact", label: "Compact", value: "0.25em" },
  { id: "normal", label: "Normal", value: "0.75em" },
  { id: "relaxed", label: "Relaxed", value: "1.25em" },
] as const;

export type ParagraphSpacingId = (typeof PARAGRAPH_SPACINGS)[number]["id"];

/** Page sizes in CSS pixels at 96 dpi. */
/**
 * Paper sizes, as Word lists them, in millimetres (portrait). The page is drawn at 96 CSS px per
 * inch (pageSizePx). The menu shows each size in centimetres.
 */
export const PAGE_SIZES = [
  { id: "a4", label: "A4", group: "paper", widthMm: 210, heightMm: 297 },
  { id: "letter", label: "US Letter", group: "paper", widthMm: 215.9, heightMm: 279.4 },
  { id: "legal", label: "US Legal", group: "paper", widthMm: 215.9, heightMm: 355.6 },
  { id: "a3", label: "A3", group: "paper", widthMm: 297, heightMm: 420 },
  { id: "a5", label: "A5", group: "paper", widthMm: 148, heightMm: 210 },
  { id: "a6", label: "A6", group: "paper", widthMm: 105, heightMm: 148 },
  { id: "tabloid", label: "Tabloid", group: "paper", widthMm: 279.4, heightMm: 431.8 },
  { id: "executive", label: "Executive", group: "paper", widthMm: 184.15, heightMm: 266.7 },
  { id: "statement", label: "Statement", group: "paper", widthMm: 139.7, heightMm: 215.9 },
  { id: "folio", label: "Folio (8.5 × 13 in)", group: "paper", widthMm: 215.9, heightMm: 330.2 },
  { id: "quarto", label: "Quarto", group: "paper", widthMm: 215, heightMm: 275 },
  { id: "10x14", label: "10 × 14 in", group: "paper", widthMm: 254, heightMm: 355.6 },
  { id: "b4-jis", label: "B4 (JIS)", group: "paper", widthMm: 257, heightMm: 364 },
  { id: "b5-jis", label: "B5 (JIS)", group: "paper", widthMm: 182, heightMm: 257 },
  { id: "b5-iso", label: "B5 (ISO)", group: "paper", widthMm: 176, heightMm: 250 },
  { id: "16k-184", label: "16K (184 × 260 mm)", group: "paper", widthMm: 184, heightMm: 260 },
  { id: "16k-195", label: "16K (195 × 270 mm)", group: "paper", widthMm: 195, heightMm: 270 },
  { id: "postcard", label: "Postcard", group: "paper", widthMm: 100, heightMm: 148 },
  { id: "env-10", label: "Envelope #10", group: "envelope", widthMm: 104.775, heightMm: 241.3 },
  { id: "env-dl", label: "Envelope DL", group: "envelope", widthMm: 110, heightMm: 220 },
  { id: "env-c5", label: "Envelope C5", group: "envelope", widthMm: 162, heightMm: 229 },
  { id: "env-b5", label: "Envelope B5", group: "envelope", widthMm: 176, heightMm: 250 },
  {
    id: "env-monarch",
    label: "Envelope Monarch",
    group: "envelope",
    widthMm: 98.425,
    heightMm: 190.5,
  },
] as const;

/** A preset, or "custom" for the size set in Custom size… */
export type PageSizeId = (typeof PAGE_SIZES)[number]["id"] | "custom";

/** Limits for Custom size…, in millimetres. */
export const CUSTOM_PAGE_SIZE_MM = { min: 50, max: 1000 };

/** Millimetres to CSS px (96 per inch), rounded to whole pixels. */
export const mmToPx = (mm: number) => Math.round((mm / 25.4) * 96);

/** Margin presets, as Word lists them, in millimetres. */
export const PAGE_MARGINS = [
  {
    id: "narrow",
    label: "Narrow",
    detail: "1.27 cm all sides",
    topMm: 12.7,
    bottomMm: 12.7,
    leftMm: 12.7,
    rightMm: 12.7,
  },
  {
    id: "normal",
    label: "Normal",
    detail: "2.54 cm all sides",
    topMm: 25.4,
    bottomMm: 25.4,
    leftMm: 25.4,
    rightMm: 25.4,
  },
  {
    id: "moderate",
    label: "Moderate",
    detail: "1.91 cm sides",
    topMm: 25.4,
    bottomMm: 25.4,
    leftMm: 19.05,
    rightMm: 19.05,
  },
  {
    id: "wide",
    label: "Wide",
    detail: "5.08 cm sides",
    topMm: 25.4,
    bottomMm: 25.4,
    leftMm: 50.8,
    rightMm: 50.8,
  },
] as const;

/** A preset, or "custom" for the margins set in Custom margins… */
export type PageMarginId = (typeof PAGE_MARGINS)[number]["id"] | "custom";

/** Limits for Custom margins…, in millimetres. */
export const CUSTOM_MARGIN_MM = { min: 0, max: 100 };

export type Orientation = "portrait" | "landscape";

export const ZOOM_LEVELS = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2];

export const MARGIN_ALIGNMENTS = ["left", "center", "right"] as const;

export type MarginAlign = (typeof MARGIN_ALIGNMENTS)[number];

/** Where a page number sits in its header or footer. */
export const PAGE_NUMBER_ALIGNS = [
  { id: "left", label: "Left" },
  { id: "center", label: "Center" },
  { id: "right", label: "Right" },
  { id: "outside", label: "Outside", detail: "Right on odd pages, left on even" },
] as const;

export type PageNumberAlignId = (typeof PAGE_NUMBER_ALIGNS)[number]["id"];

export type PageNumberPositionId = "none" | `${"top" | "bottom"}-${PageNumberAlignId}`;

export const PAGE_NUMBER_FORMATS = [
  { id: "plain", label: "Plain number" },
  { id: "page", label: "Page X" },
  { id: "page-of", label: "Page X of Y" },
] as const;

export type PageNumberFormatId = (typeof PAGE_NUMBER_FORMATS)[number]["id"];

/** Number styles for page numbers (Format page numbers…). */
export const PAGE_NUMBER_STYLES = [
  { id: "decimal", label: "1, 2, 3" },
  { id: "lower-alpha", label: "a, b, c" },
  { id: "upper-alpha", label: "A, B, C" },
  { id: "lower-roman", label: "i, ii, iii" },
  { id: "upper-roman", label: "I, II, III" },
] as const;

export type PageNumberStyleId = (typeof PAGE_NUMBER_STYLES)[number]["id"];

/** A CSS font size ("12px", "11pt", "1.5em") in px, or null when it isn't a plain length. */
export function fontSizeInPx(value: string) {
  const match = /^(\d+(?:\.\d+)?)(px|pt|r?em)?$/.exec(value.trim());
  if (!match) return null;
  const size = Number(match[1]);
  const unit = match[2];
  if (unit === "pt") return (size * 4) / 3;
  if (unit === "em" || unit === "rem") return size * 16;
  return size;
}
