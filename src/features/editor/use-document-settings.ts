import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";

import {
  DOCUMENT_THEMES,
  PAGE_MARGINS,
  PAGE_SIZES,
  mmToPx,
  PARAGRAPH_SPACINGS,
  ZOOM_LEVELS,
  type Orientation,
  type PageBorderId,
  type PageMarginId,
  type PageSizeId,
  type ParagraphSpacingId,
} from "./document-presets";
import type { HeaderFooterSettings } from "./header-footer";

export interface CustomPageSize {
  widthMm: number;
  heightMm: number;
}

/** Page margins in millimetres. */
export interface PageMargins {
  topMm: number;
  bottomMm: number;
  leftMm: number;
  rightMm: number;
}

export type RibbonTab =
  | "home"
  | "insert"
  | "design"
  | "layout"
  | "view"
  | "settings"
  | "header-footer";

interface DocumentSettings extends HeaderFooterSettings {
  /** The name the user gave the document; "" while untitled. Used for exported file names. */
  documentName: string;
  ribbonTab: RibbonTab;
  panelOpen: boolean;
  statusBarVisible: boolean;
  zoom: number;
  themeId: string;
  paragraphSpacing: ParagraphSpacingId;
  pageSize: PageSizeId;
  /** The size Custom size… set, used when pageSize is "custom". */
  customPageSize: CustomPageSize;
  orientation: Orientation;
  margins: PageMarginId;
  /** The margins Custom margins… set, used when margins is "custom". */
  customMargins: PageMargins;
  /** Colors (properties panel): CSS colors, or null for the theme's own. */
  pageColor: string | null;
  textColor: string | null;
  /** Headings and links. */
  accentColor: string | null;
  /** Pale diagonal text behind every page; "" for none. */
  watermark: string;
  pageBorder: PageBorderId;
  set: (patch: Partial<Omit<DocumentSettings, "set" | "zoomBy">>) => void;
  /** Steps through ZOOM_LEVELS: 1 zooms in, -1 zooms out. */
  zoomBy: (step: 1 | -1) => void;
}

/** The page colors offered before version 1 of the saved settings, and the nearest new ones. */
const OLD_PAGE_COLORS: Record<string, string> = {
  "color-mix(in oklab, var(--primary) 12%, var(--card))": "var(--page-lavender)",
  "color-mix(in oklab, var(--warning) 20%, var(--card))": "var(--page-cream)",
  "color-mix(in oklab, var(--success) 16%, var(--card))": "var(--page-mint)",
  "color-mix(in oklab, var(--info) 16%, var(--card))": "var(--page-sky)",
  "color-mix(in oklab, var(--destructive) 12%, var(--card))": "var(--page-rose)",
  "var(--muted)": "var(--page-gray)",
};

export function replaceOldPageColor(stored: unknown) {
  const settings = stored as Partial<DocumentSettings>;
  const color = settings.pageColor;
  return color ? { ...settings, pageColor: OLD_PAGE_COLORS[color] ?? color } : settings;
}

/** How the editor looks on screen; none of it changes the document. */
export const DEFAULT_VIEW = { panelOpen: true, statusBarVisible: true, zoom: 1 };

/** View and page setup for the editor, kept across reloads. */
export const useDocumentSettings = create<DocumentSettings>()(
  persist(
    (set, get) => ({
      documentName: "",
      ribbonTab: "home",
      ...DEFAULT_VIEW,
      themeId: "office",
      paragraphSpacing: "normal",
      pageSize: "a4",
      customPageSize: { widthMm: 210, heightMm: 297 },
      orientation: "portrait",
      margins: "normal",
      customMargins: { topMm: 25.4, bottomMm: 25.4, leftMm: 25.4, rightMm: 25.4 },
      pageColor: null,
      textColor: null,
      accentColor: null,
      watermark: "",
      pageBorder: "none",
      differentFirstPage: false,
      differentOddEven: false,
      firstHeader: { text: "", align: "left" },
      firstFooter: { text: "", align: "left" },
      evenHeader: { text: "", align: "left" },
      evenFooter: { text: "", align: "left" },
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
      set: (patch) => set(patch),
      zoomBy: (step) => {
        const { zoom } = get();
        const next =
          step > 0
            ? ZOOM_LEVELS.find((level) => level > zoom)
            : [...ZOOM_LEVELS].reverse().find((level) => level < zoom);
        if (next !== undefined) set({ zoom: next });
      },
    }),
    {
      name: "editor-settings",
      version: 1,
      migrate: (stored, version) =>
        (version < 1 ? replaceOldPageColor(stored) : stored) as DocumentSettings,
      partialize: ({ set: _set, zoomBy: _zoomBy, ...settings }) => settings,
    },
  ),
);

/**
 * Margins in CSS px for a page of `width` × `height` px. On small pages (A6, envelopes) wide
 * margins would leave no room for text: each margin is kept within 30% of the shorter side.
 */
export function marginsPx(margins: PageMargins, width: number, height: number) {
  const limit = Math.round(Math.min(width, height) * 0.3);
  const px = (mm: number) => Math.min(mmToPx(mm), limit);
  return {
    marginTop: px(margins.topMm),
    marginBottom: px(margins.bottomMm),
    marginLeft: px(margins.leftMm),
    marginRight: px(margins.rightMm),
  };
}

/** The margins for a margins setting: a preset, or the custom margins (in millimetres). */
export function resolveMargins(
  id: PageMarginId,
  custom: PageMargins,
): PageMargins & { label: string } {
  if (id === "custom") return { label: "Custom", ...custom };
  return PAGE_MARGINS.find((m) => m.id === id) ?? PAGE_MARGINS[1];
}

/** The page size for a size setting: a preset, or the custom size (in millimetres). */
export function resolvePageSize(
  id: PageSizeId,
  custom: CustomPageSize,
): { label: string; widthMm: number; heightMm: number } {
  if (id === "custom") return { label: "Custom size", ...custom };
  return PAGE_SIZES.find((p) => p.id === id) ?? PAGE_SIZES[0];
}

/**
 * CSS variables for the Design tab's theme and spacing and the panel's colors, set on the page
 * (and the printout). An accent color replaces the theme's heading color.
 */
export function useDocumentVariables(): Record<string, string> {
  const themeId = useDocumentSettings((s) => s.themeId);
  const spacingId = useDocumentSettings((s) => s.paragraphSpacing);
  const pageColor = useDocumentSettings((s) => s.pageColor);
  const textColor = useDocumentSettings((s) => s.textColor);
  const accentColor = useDocumentSettings((s) => s.accentColor);
  const theme = DOCUMENT_THEMES.find((t) => t.id === themeId) ?? DOCUMENT_THEMES[0];
  const spacing = PARAGRAPH_SPACINGS.find((s) => s.id === spacingId) ?? PARAGRAPH_SPACINGS[1];

  return {
    "--doc-heading-color": accentColor ?? theme?.headingColor ?? "var(--foreground)",
    "--doc-accent-color": accentColor ?? "var(--primary)",
    "--doc-text-color": textColor ?? "var(--card-foreground)",
    "--doc-page-color": pageColor ?? "var(--card)",
    "--doc-heading-font": theme?.headingFont ?? "inherit",
    "--doc-body-font": theme?.bodyFont ?? "inherit",
    "--doc-paragraph-spacing": spacing.value,
  };
}

/** Header, footer and page number settings (Insert › Header & footer). */
export function useHeaderFooter(): HeaderFooterSettings {
  return useDocumentSettings(
    useShallow((s) => ({
      differentFirstPage: s.differentFirstPage,
      differentOddEven: s.differentOddEven,
      firstHeader: s.firstHeader,
      firstFooter: s.firstFooter,
      evenHeader: s.evenHeader,
      evenFooter: s.evenFooter,
      headerFromTopMm: s.headerFromTopMm,
      footerFromBottomMm: s.footerFromBottomMm,
      headerText: s.headerText,
      headerAlign: s.headerAlign,
      headerRuns: s.headerRuns,
      footerText: s.footerText,
      footerAlign: s.footerAlign,
      footerRuns: s.footerRuns,
      pageNumbers: s.pageNumbers,
      pageNumberFormat: s.pageNumberFormat,
      numberFirstPage: s.numberFirstPage,
      pageNumberStyle: s.pageNumberStyle,
      pageNumberStart: s.pageNumberStart,
    })),
  );
}
