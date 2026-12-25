import { mmToPx, type Orientation } from "./document-presets";
import { bandLinePx, isBandUsed, marginWithBand, type Band } from "./header-footer";
import {
  marginsPx,
  resolveMargins,
  resolvePageSize,
  useDocumentSettings,
  useHeaderFooter,
} from "./use-document-settings";
import { useHeaderFooterEditing } from "./use-header-footer-editing";

/**
 * Page width, height and margins in CSS pixels for the current page setup. `width` and `height`
 * are the first section's (the document's orientation); `sizes` has both orientations, for
 * documents with landscape and portrait pages. As in Word, a header or footer that reaches past
 * its margin makes the margin bigger, so the text starts after it.
 */
export function usePageGeometry() {
  const pageSize = useDocumentSettings((s) => s.pageSize);
  const orientation = useDocumentSettings((s) => s.orientation);
  const marginsId = useDocumentSettings((s) => s.margins);
  const customPageSize = useDocumentSettings((s) => s.customPageSize);
  const customMargins = useDocumentSettings((s) => s.customMargins);

  const size = resolvePageSize(pageSize, customPageSize);
  const width = mmToPx(size.widthMm);
  const height = mmToPx(size.heightMm);
  const sizes: Record<Orientation, { width: number; height: number }> = {
    portrait: { width, height },
    landscape: { width: height, height: width },
  };

  const headerFooter = useHeaderFooter();
  const editing = useHeaderFooterEditing((s) => s.editing?.band ?? null);
  const base = marginsPx(resolveMargins(marginsId, customMargins), width, height);
  const shorter = Math.min(width, height);
  const grown = (band: Band, margin: number, distanceMm: number) =>
    editing === band || isBandUsed(headerFooter, band)
      ? marginWithBand(distanceMm, margin, shorter, bandLinePx(headerFooter, band))
      : margin;

  return {
    ...sizes[orientation],
    orientation,
    sizes,
    ...base,
    marginTop: grown("header", base.marginTop, headerFooter.headerFromTopMm),
    marginBottom: grown("footer", base.marginBottom, headerFooter.footerFromBottomMm),
  };
}

export type PageGeometry = ReturnType<typeof usePageGeometry>;
