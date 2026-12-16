/** Turns a cell value into display or export text without "[object Object]" surprises. */
export function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return String(value);
  }
  if (value instanceof Date) return value.toISOString();
  return JSON.stringify(value) ?? "";
}

/** Accepts Date, ISO string or epoch ms. Returns undefined for anything else. */
export function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") return new Date(value);
  return undefined;
}

/** A column's human name: `meta.label`, else its id. */
export function getColumnLabel(column: { id: string; columnDef: { meta?: { label?: string } } }) {
  return column.columnDef.meta?.label ?? column.id;
}
