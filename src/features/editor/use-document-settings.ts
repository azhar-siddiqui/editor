import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";

import {
  DOCUMENT_THEMES,
  PAGE_MARGINS,
  PAGE_SIZES,
  PARAGRAPH_SPACINGS,
  ZOOM_LEVELS,
  type Orientation,
  type PageMarginId,
  type PageSizeId,
  type ParagraphSpacingId,
} from "./document-presets";
import type { HeaderFooterSettings } from "./header-footer";

export type RibbonTab = "home" | "insert" | "design" | "layout" | "view";

interface DocumentSettings extends HeaderFooterSettings {
  ribbonTab: RibbonTab;
  panelOpen: boolean;
  statusBarVisible: boolean;
  zoom: number;
  themeId: string;
  paragraphSpacing: ParagraphSpacingId;
  pageSize: PageSizeId;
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

  const size = PAGE_SIZES.find((p) => p.id === pageSize) ?? PAGE_SIZES[0];
  const margins = PAGE_MARGINS.find((m) => m.id === marginsId) ?? PAGE_MARGINS[1];
  const sizes: Record<Orientation, { width: number; height: number }> = {
    portrait: { width: size.width, height: size.height },
    landscape: { width: size.height, height: size.width },
  };

  return {
    ...sizes[orientation],
    orientation,
    sizes,
    marginX: margins.x,
    marginY: margins.y,
  };
}

export type PageGeometry = ReturnType<typeof usePageGeometry>;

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
