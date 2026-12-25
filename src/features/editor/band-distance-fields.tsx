import { formatMeasure } from "@/lib/format";

import { CUSTOM_MARGIN_MM } from "./document-presets";
import { maxBandDistanceMm } from "./header-footer";
import { NumberField } from "./number-field";
import { parseMarginCentimetres } from "./page-margins-menu";
import { useDocumentSettings } from "./use-document-settings";
import { usePageGeometry } from "./use-page-geometry";

const cm = (mm: number) => formatMeasure(mm / 10);

const DISTANCES = [
  { key: "headerFromTopMm", label: "Header from top" },
  { key: "footerFromBottomMm", label: "Footer from bottom" },
] as const;

/** How far the header and footer sit from the page's edges (ribbon and properties panel). */
export function BandDistanceFields({ inline }: { inline?: boolean }) {
  const headerFromTopMm = useDocumentSettings((s) => s.headerFromTopMm);
  const footerFromBottomMm = useDocumentSettings((s) => s.footerFromBottomMm);
  const set = useDocumentSettings((s) => s.set);
  const { width, height } = usePageGeometry();
  const max = maxBandDistanceMm(Math.min(width, height));
  const parse = (text: string) => {
    const mm = parseMarginCentimetres(text);
    return mm !== null && mm <= max ? mm : null;
  };
  const values = { headerFromTopMm, footerFromBottomMm };

  return DISTANCES.map(({ key, label }) => (
    <NumberField
      key={`${key}-${values[key]}`}
      inline={inline}
      label={inline ? label : `${label} in cm`}
      unit="cm"
      value={cm(values[key])}
      parse={parse}
      error={`Enter ${cm(CUSTOM_MARGIN_MM.min)} to ${cm(max)} cm.`}
      onCommit={(mm) => set({ [key]: mm })}
    />
  ));
}
