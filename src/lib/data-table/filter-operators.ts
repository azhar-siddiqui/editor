import type { FilterOperator, FilterVariant, JoinOperator } from "./types";

export interface FilterOperatorOption {
  label: string;
  value: FilterOperator;
}

const TEXT_OPERATORS: FilterOperatorOption[] = [
  { label: "Contains", value: "iLike" },
  { label: "Does not contain", value: "notILike" },
  { label: "Is", value: "eq" },
  { label: "Is not", value: "ne" },
  { label: "Is empty", value: "isEmpty" },
  { label: "Is not empty", value: "isNotEmpty" },
];

const NUMERIC_OPERATORS: FilterOperatorOption[] = [
  { label: "Is", value: "eq" },
  { label: "Is not", value: "ne" },
  { label: "Is less than", value: "lt" },
  { label: "Is less than or equal to", value: "lte" },
  { label: "Is greater than", value: "gt" },
  { label: "Is greater than or equal to", value: "gte" },
  { label: "Is between", value: "isBetween" },
  { label: "Is empty", value: "isEmpty" },
  { label: "Is not empty", value: "isNotEmpty" },
];

const DATE_OPERATORS: FilterOperatorOption[] = [
  { label: "Is", value: "eq" },
  { label: "Is not", value: "ne" },
  { label: "Is before", value: "lt" },
  { label: "Is after", value: "gt" },
  { label: "Is on or before", value: "lte" },
  { label: "Is on or after", value: "gte" },
  { label: "Is between", value: "isBetween" },
  { label: "Is relative to today", value: "isRelativeToToday" },
  { label: "Is empty", value: "isEmpty" },
  { label: "Is not empty", value: "isNotEmpty" },
];

const SELECT_OPERATORS: FilterOperatorOption[] = [
  { label: "Has any of", value: "inArray" },
  { label: "Has none of", value: "notInArray" },
  { label: "Is empty", value: "isEmpty" },
  { label: "Is not empty", value: "isNotEmpty" },
];

const BOOLEAN_OPERATORS: FilterOperatorOption[] = [
  { label: "Is", value: "eq" },
  { label: "Is not", value: "ne" },
];

export const FILTER_OPERATORS: Record<FilterVariant, FilterOperatorOption[]> = {
  text: TEXT_OPERATORS,
  number: NUMERIC_OPERATORS,
  range: NUMERIC_OPERATORS,
  date: DATE_OPERATORS,
  dateRange: DATE_OPERATORS,
  select: SELECT_OPERATORS,
  multiSelect: SELECT_OPERATORS,
  boolean: BOOLEAN_OPERATORS,
};

export const JOIN_OPERATORS: { label: string; value: JoinOperator }[] = [
  { label: "And", value: "and" },
  { label: "Or", value: "or" },
];

/** The operator a new filter starts with. */
export function getDefaultFilterOperator(variant: FilterVariant): FilterOperator {
  switch (variant) {
    case "text":
      return "iLike";
    case "range":
    case "dateRange":
      return "isBetween";
    case "select":
    case "multiSelect":
      return "inArray";
    case "number":
    case "date":
    case "boolean":
      return "eq";
  }
}

export function getFilterOperators(variant: FilterVariant) {
  return FILTER_OPERATORS[variant];
}

/** Operators that need no value from the user. */
export function isValuelessOperator(operator: FilterOperator) {
  return operator === "isEmpty" || operator === "isNotEmpty";
}

/** Operators whose value is a list (`[from, to]` or the picked options). */
export function isArrayOperator(operator: FilterOperator) {
  return (
    operator === "isBetween" ||
    operator === "isRelativeToToday" ||
    operator === "inArray" ||
    operator === "notInArray"
  );
}

/** The value to keep when switching operators: the old one if its shape still fits, else empty. */
export function valueForOperator(
  operator: FilterOperator,
  previous: string | string[],
  previousOperator?: FilterOperator,
): string | string[] {
  if (isValuelessOperator(operator)) return "";
  const wantsArray = isArrayOperator(operator);
  // Day offsets and dates don't convert into each other.
  const relative = (op?: FilterOperator) => op === "isRelativeToToday";
  if (previousOperator && relative(operator) !== relative(previousOperator)) {
    return wantsArray ? [] : "";
  }
  if (wantsArray === Array.isArray(previous)) return previous;
  if (wantsArray) return typeof previous === "string" && previous ? [previous] : [];
  return Array.isArray(previous) ? (previous.find(Boolean) ?? "") : previous;
}

/** Quick picks for "is relative to today", as `[fromDays, toDays]` offsets. */
export const RELATIVE_DATE_PRESETS: { label: string; value: [string, string] }[] = [
  { label: "Today", value: ["0", "0"] },
  { label: "Yesterday", value: ["-1", "-1"] },
  { label: "Last 7 days", value: ["-7", "0"] },
  { label: "Last 30 days", value: ["-30", "0"] },
  { label: "Last 90 days", value: ["-90", "0"] },
  { label: "Next 7 days", value: ["0", "7"] },
  { label: "Next 30 days", value: ["0", "30"] },
];
