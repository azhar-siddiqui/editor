import { cn } from "cn";

import { MARGIN_ALIGNMENTS } from "./document-presets";
import {
  bandLinePx,
  bandOffset,
  marginText,
  type Band,
  type HeaderFooterSettings,
  type MarginLine,
} from "./header-footer";
import { MarginTokens } from "./margin-tokens";

const MARGIN_BAND_CLASS =
  "doc-margin-band absolute inset-x-0 grid gap-4 text-xs text-muted-foreground tabular-nums";

/**
 * Classes for a band and its slots. A center slot sits in the middle of the page, which leaves
 * each side less than half of it; without one, the left and right text can use the whole line.
 */
export function bandClasses(band: Band, hasCenter: boolean) {
  return {
    band: cn(
      MARGIN_BAND_CLASS,
      hasCenter ? "grid-cols-[1fr_auto_1fr]" : "grid-cols-[auto_auto] justify-between",
      band === "header" ? "top-0" : "bottom-0",
    ),
    slot: {
      left: "col-start-1 row-start-1 justify-self-start",
      center: "col-start-2 row-start-1 justify-self-center",
      right: cn(hasCenter ? "col-start-3" : "col-start-2", "row-start-1 justify-self-end"),
    },
  };
}

/** The margin a header or footer sits in, in CSS px. */
export interface BandBox {
  /** The top margin for a header, the bottom margin for a footer. */
  height: number;
  marginLeft: number;
  marginRight: number;
  /** Distance from the page's edge, in millimetres. */
  distanceMm: number;
}

export function bandBoxStyle(band: Band, box: BandBox, settings: HeaderFooterSettings) {
  const offset = bandOffset(box.distanceMm, box.height, bandLinePx(settings, band));
  return {
    height: box.height,
    paddingLeft: box.marginLeft,
    paddingRight: box.marginRight,
    ...(band === "header"
      ? { paddingTop: offset, alignContent: "start" }
      : { paddingBottom: offset, alignContent: "end" }),
  };
}

/** A header or footer drawn in one sheet's top or bottom margin. */
export function PageMarginBand({
  line,
  band,
  page,
  pages,
  settings,
  box,
}: {
  line: MarginLine;
  band: Band;
  page: number;
  pages: number;
  settings: HeaderFooterSettings;
  box: BandBox;
}) {
  const classes = bandClasses(band, line.center.length > 0);
  return (
    <div aria-hidden className={classes.band} style={bandBoxStyle(band, box, settings)}>
      {MARGIN_ALIGNMENTS.filter((align) => line[align].length > 0).map((align) => (
        <span key={align} className={cn("max-w-full min-w-0 truncate", classes.slot[align])}>
          <MarginTokens
            tokens={line[align]}
            show={(tokens) => marginText(tokens, page, pages, settings)}
          />
        </span>
      ))}
    </div>
  );
}
