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
  type PageMarginId,
  type PageSizeId,
  type ParagraphSpacingId,
} from "./document-presets";
import type { HeaderFooterSettings } from "./header-footer";

export interface CustomPageSize {
  widthMm: number;
  heightMm: number;
}

export type RibbonTab = "home" | "insert" | "design" | "layout" | "view";

interface DocumentSettings extends HeaderFooterSettings {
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
  set: (patch: Partial<Omit<DocumentSettings, "set" | "zoomBy">>) => void;
  /** Steps through ZOOM_LEVELS: 1 zooms in, -1 zooms out. */
  zoomBy: (step: 1 | -1) => void;
}

/** View and page setup for the editor, kept across reloads. */
export const useDocumentSettings = create<DocumentSettings>()(
  persist(
    (set, get) => ({
      ribbonTab: "home",
      panelOpen: true,
      statusBarVisible: true,
      zoom: 1,
      themeId: "office",
      paragraphSpacing: "normal",
      pageSize: "a4",
      customPageSize: { widthMm: 210, heightMm: 297 },
      orientation: "portrait",
      margins: "normal",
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
      partialize: ({ set: _set, zoomBy: _zoomBy, ...settings }) => settings,
    },
  ),
);

/**
 * Page width, height and margins in CSS pixels for the current page setup. `width` and `height`
 * are the first section's (the document's orientation); `sizes` has both orientations, for
 * documents with landscape and portrait pages.
 */
export function usePageGeometry() {
  const pageSize = useDocumentSettings((s) => s.pageSize);
  const orientation = useDocumentSettings((s) => s.orientation);
  const marginsId = useDocumentSettings((s) => s.margins);

  const customPageSize = useDocumentSettings((s) => s.customPageSize);

  const size = resolvePageSize(pageSize, customPageSize);
  const width = mmToPx(size.widthMm);
  const height = mmToPx(size.heightMm);
  const margins = PAGE_MARGINS.find((m) => m.id === marginsId) ?? PAGE_MARGINS[1];
  const sizes: Record<Orientation, { width: number; height: number }> = {
    portrait: { width, height },
    landscape: { width: height, height: width },
  };
  // On small pages (A6, envelopes) wide margins would leave no room for text: keep each margin
  // within 30% of the page's shorter side.
  const limit = Math.round(Math.min(width, height) * 0.3);

  return {
    ...sizes[orientation],
    orientation,
    sizes,
    marginX: Math.min(margins.x, limit),
    marginY: Math.min(margins.y, limit),
  };
}

export type PageGeometry = ReturnType<typeof usePageGeometry>;

/** The page size for a size setting: a preset, or the custom size (in millimetres). */
export function resolvePageSize(
  id: PageSizeId,
  custom: CustomPageSize,
): { label: string; widthMm: number; heightMm: number } {
  if (id === "custom") return { label: "Custom size", ...custom };
  return PAGE_SIZES.find((p) => p.id === id) ?? PAGE_SIZES[0];
}

/** CSS variables for the Design tab's theme and spacing, set on the page (and the printout). */
export function useDocumentVariables(): Record<string, string> {
  const themeId = useDocumentSettings((s) => s.themeId);
  const spacingId = useDocumentSettings((s) => s.paragraphSpacing);
  const theme = DOCUMENT_THEMES.find((t) => t.id === themeId) ?? DOCUMENT_THEMES[0];
  const spacing = PARAGRAPH_SPACINGS.find((s) => s.id === spacingId) ?? PARAGRAPH_SPACINGS[1];

  return {
    "--doc-heading-color": theme?.headingColor ?? "var(--foreground)",
    "--doc-heading-font": theme?.headingFont ?? "inherit",
    "--doc-body-font": theme?.bodyFont ?? "inherit",
    "--doc-paragraph-spacing": spacing.value,
  };
}

/** Header, footer and page number settings (Insert › Header & footer). */
export function useHeaderFooter(): HeaderFooterSettings {
  return useDocumentSettings(
    useShallow((s) => ({
      headerText: s.headerText,
      headerAlign: s.headerAlign,
      footerText: s.footerText,
      footerAlign: s.footerAlign,
      pageNumbers: s.pageNumbers,
      pageNumberFormat: s.pageNumberFormat,
      numberFirstPage: s.numberFirstPage,
      pageNumberStyle: s.pageNumberStyle,
      pageNumberStart: s.pageNumberStart,
    })),
  );
}
