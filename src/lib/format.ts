/** Shared display formatters. Never format numbers or percentages by hand. */

const numberFormatter = new Intl.NumberFormat();

export const formatNumber = (value: number) => numberFormatter.format(value);

const plainPercentFormatter = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 0,
});

/** `1.25` → `125%` (no sign, for zoom levels and progress). */
export const formatPercent = (ratio: number) => plainPercentFormatter.format(ratio);

const measureFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

/** A length with at most two decimals, e.g. `21.59` or `29.7` (for page sizes in cm). */
export const formatMeasure = (value: number) => measureFormatter.format(value);
