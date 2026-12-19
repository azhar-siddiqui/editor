/**
 * Choices the document editor offers. These describe document content (what the user writes),
 * not app chrome, so fonts and colors here are the document's own, picked by the user.
 * Colors are app tokens so documents follow light and dark themes.
 */

export interface FontOption {
  label: string;
  value: string;
}

export const DOCUMENT_FONTS: FontOption[] = [
  { label: "Inter", value: "Inter Variable, sans-serif" },
  { label: "Geist", value: "Geist Variable, sans-serif" },
  { label: "System UI", value: "system-ui, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Times New Roman", value: "Times New Roman, serif" },
  { label: "Monospace", value: "ui-monospace, monospace" },
];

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

/** Paragraph styles shown in the Home tab gallery and the properties panel. */
export type StyleId =
  | "normal"
  | "no-spacing"
  | "heading-1"
  | "heading-2"
  | "heading-3"
  | "title"
  | "subtitle"
  | "subtle-emphasis"
  | "quote";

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
  { id: "title", label: "Title" },
  { id: "subtitle", label: "Subtitle" },
  { id: "subtle-emphasis", label: "Subtle Emphasis" },
  { id: "quote", label: "Quote" },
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
export const PAGE_SIZES = [
  { id: "a4", label: "A4", detail: "21 × 29.7 cm", width: 794, height: 1123 },
  { id: "letter", label: "Letter", detail: "8.5 × 11 in", width: 816, height: 1056 },
  { id: "legal", label: "Legal", detail: "8.5 × 14 in", width: 816, height: 1344 },
] as const;

export type PageSizeId = (typeof PAGE_SIZES)[number]["id"];

export const PAGE_MARGINS = [
  { id: "narrow", label: "Narrow", detail: "1.27 cm all sides", x: 48, y: 48 },
  { id: "normal", label: "Normal", detail: "2.54 cm all sides", x: 96, y: 96 },
  { id: "moderate", label: "Moderate", detail: "1.91 cm sides", x: 72, y: 96 },
  { id: "wide", label: "Wide", detail: "5.08 cm sides", x: 192, y: 96 },
] as const;

export type PageMarginId = (typeof PAGE_MARGINS)[number]["id"];

export type Orientation = "portrait" | "landscape";

export const ZOOM_LEVELS = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2];
