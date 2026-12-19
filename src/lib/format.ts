/** Shared display formatters. Never format money, numbers or percentages by hand. */

// Store currency. Move to settings once the app has them.
export const STORE_CURRENCY = "USD";

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: STORE_CURRENCY,
});

const compactCurrencyFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: STORE_CURRENCY,
  notation: "compact",
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat();

const percentFormatter = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

export const formatCurrency = (amount: number) => currencyFormatter.format(amount);
export const formatCompactCurrency = (amount: number) => compactCurrencyFormatter.format(amount);
export const formatNumber = (value: number) => numberFormatter.format(value);
/** `0.124` → `+12.4%` */
export const formatChange = (ratio: number) => percentFormatter.format(ratio);

const plainPercentFormatter = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 0,
});

/** `1.25` → `125%` (no sign, for zoom levels and progress). */
export const formatPercent = (ratio: number) => plainPercentFormatter.format(ratio);
