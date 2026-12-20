import { cn } from "cn";

import { MARGIN_ALIGNMENTS } from "./document-presets";
import { marginText, type HeaderFooterSettings, type MarginLine } from "./header-footer";

const ALIGN_CLASS = { left: "text-left", center: "text-center", right: "text-right" } as const;

/** A header or footer drawn in one sheet's top or bottom margin. */
export function PageMarginBand({
  line,
  band,
  page,
  pages,
  settings,
  height,
  marginLeft,
  marginRight,
}: {
  line: MarginLine;
  band: "header" | "footer";
  page: number;
  pages: number;
  settings: HeaderFooterSettings;
  /** The top margin for a header, the bottom margin for a footer. */
  height: number;
  marginLeft: number;
  marginRight: number;
}) {
  return (
    <div
      className={cn(
        "doc-margin-band absolute inset-x-0 grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-xs text-muted-foreground",
        band === "header" ? "top-0" : "bottom-0",
      )}
      style={{ height, paddingLeft: marginLeft, paddingRight: marginRight }}
    >
      {MARGIN_ALIGNMENTS.map((align) => (
        <span key={align} className={cn("min-w-0 truncate tabular-nums", ALIGN_CLASS[align])}>
          {marginText(line[align], page, pages, settings)}
        </span>
      ))}
    </div>
  );
}
